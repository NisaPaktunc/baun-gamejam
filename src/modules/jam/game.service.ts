import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";
import { assertTeamAccess } from "@/modules/team/team.service";
import { jamDeadline } from "./jam.service";
import { assertPlayableBuild, playUrl } from "@/modules/play/play";
import { storage } from "@/modules/files/storage";

const id = z.string().cuid();
const https = z.string().url().max(500).refine((u) => u.startsWith("https://"), "https bağlantısı girin");

const gameSchema = z.object({
  teamId: id,
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().min(10).max(5000),
  genre: z.string().trim().min(2).max(60),
  engine: z.string().trim().min(2).max(60),
  technologies: z.string().trim().max(300).optional(),
  playInstructions: z.string().trim().max(3000).optional(),
  coverFileId: id.optional(),
  /** Verilmezse mevcut ekran görüntüleri/emek kayıtları korunur. */
  screenshotFileIds: z.array(id).max(10).optional(),
  videoUrl: https.optional(),
  repoUrl: https.optional(),
  downloadUrl: https.optional(),
  credits: z.array(z.object({ userId: id, role: z.string().trim().min(2).max(60) })).max(10).optional(),
});

/** Son tarih kontrolü: süre bitince yalnızca organizatör (denetim kaydıyla) değişiklik yapabilir (kabul testi 13). */
async function assertOpen(p: Principal, eventId: string) {
  const { start, end } = await jamDeadline(eventId);
  const now = new Date();
  if (can(p, "event.manage", eventId)) return true;
  if (now < start) throw new AppError("CONFLICT", "Jam henüz başlamadı.");
  if (now > end) throw new AppError("CONFLICT", "Teslim süresi doldu.");
  return false;
}

const slugify = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "oyun";

export async function saveGame(p: Principal | null, input: unknown) {
  const { teamId, screenshotFileIds, credits, ...d } = gameSchema.parse(input);
  const { team } = await assertTeamAccess(p, teamId, true);
  const privileged = await assertOpen(p!, team.eventId);
  // Görsel ya kaydeden kişinindir ya da bir takım arkadaşı tarafından bu oyuna zaten eklenmiştir.
  const prev = await db.game.findUnique({ where: { teamId }, select: { coverFileId: true, screenshots: { select: { fileId: true } } } });
  const attached = new Set([prev?.coverFileId, ...(prev?.screenshots.map((s) => s.fileId) ?? [])]);
  const files = [...new Set([d.coverFileId, ...(screenshotFileIds ?? [])].filter((x): x is string => !!x && !attached.has(x)))];
  if (files.length && (await db.fileObject.count({ where: { id: { in: files }, ownerId: p!.id, visibility: "PUBLIC", mime: { startsWith: "image/" } } })) !== files.length)
    throw new AppError("VALIDATION", "Görsel dosyaları geçersiz.");
  const memberIds = new Set((await db.teamMember.findMany({ where: { teamId }, select: { userId: true } })).map((m) => m.userId));
  if (credits?.some((c) => !memberIds.has(c.userId))) throw new AppError("VALIDATION", "Emeği geçenler takım üyesi olmalı.");
  return db.$transaction(async (tx) => {
    const existing = await tx.game.findUnique({ where: { teamId } });
    const game = existing
      ? await tx.game.update({ where: { id: existing.id }, data: { ...d, ...Object.fromEntries((["technologies", "playInstructions", "videoUrl", "repoUrl", "downloadUrl"] as const).map((k) => [k, d[k] ?? null])) } })
      : await tx.game.create({ data: { ...d, teamId, eventId: team.eventId, slug: `${slugify(d.title)}-${randomBytes(3).toString("hex")}` } });
    if (screenshotFileIds) {
      await tx.gameScreenshot.deleteMany({ where: { gameId: game.id } });
      await tx.gameScreenshot.createMany({ data: [...new Set(screenshotFileIds)].map((fileId, order) => ({ gameId: game.id, fileId, order })) });
    }
    if (credits) {
      await tx.gameCredit.deleteMany({ where: { gameId: game.id } });
      await tx.gameCredit.createMany({ data: credits.map((c) => ({ gameId: game.id, ...c })) });
    }
    await audit({ actorId: p!.id, eventId: team.eventId, action: privileged ? "game.save_privileged" : "game.save", entity: "Game", entityId: game.id }, tx);
    return game;
  });
}

const versionSchema = z.object({ gameId: id, buildFileId: id.optional(), isHtml5: z.boolean().default(false), notes: z.string().trim().max(2000).optional() });

/** Sürümlü teslim: her teslim yeni sürüm numarası alır, zaman damgası ve teslim eden kaydedilir. */
export async function submitVersion(p: Principal | null, input: unknown) {
  const d = versionSchema.parse(input);
  const g = await db.game.findUnique({ where: { id: d.gameId } });
  if (!g) throw new AppError("NOT_FOUND", "Oyun bulunamadı.");
  await assertTeamAccess(p, g.teamId, true);
  await assertOpen(p!, g.eventId);
  const build = d.buildFileId ? await db.fileObject.findFirst({ where: { id: d.buildFileId, ownerId: p!.id, mime: "application/zip" } }) : null;
  if (d.buildFileId && !build) throw new AppError("VALIDATION", "Oyun dosyası geçersiz.");
  if (d.isHtml5) {
    if (!build) throw new AppError("VALIDATION", "Tarayıcıda oynatmak için .zip paketini yükleyin.");
    assertPlayableBuild(await storage.get(build.storageKey));
  }
  if (!d.buildFileId && !g.downloadUrl) throw new AppError("VALIDATION", "Oyun dosyası veya indirme bağlantısı gerekli.");
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        const last = await tx.gameVersion.findFirst({ where: { gameId: g.id }, orderBy: { version: "desc" }, select: { version: true } });
        const v = await tx.gameVersion.create({ data: { gameId: g.id, version: (last?.version ?? 0) + 1, buildFileId: d.buildFileId, isHtml5: d.isHtml5, notes: d.notes, submittedById: p!.id } });
        await audit({ actorId: p!.id, eventId: g.eventId, action: "game.version", entity: "GameVersion", entityId: v.id, meta: { version: v.version } }, tx);
        return v;
      });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  throw new AppError("CONFLICT", "Eş zamanlı teslim çakışması, tekrar deneyin.");
}

/** Jüriye sunulacak sürüm kesinleştirilir; süre bitince takım değiştiremez. */
export async function finalizeVersion(p: Principal | null, gameId: string, versionId: string) {
  const g = await db.game.findUnique({ where: { id: gameId } });
  if (!g) throw new AppError("NOT_FOUND", "Oyun bulunamadı.");
  await assertTeamAccess(p, g.teamId, true).catch((e) => { if (!can(p, "event.manage", g.eventId)) throw e; });
  await assertOpen(p!, g.eventId);
  if (!(await db.gameVersion.findFirst({ where: { id: versionId, gameId } }))) throw new AppError("NOT_FOUND", "Sürüm bulunamadı.");
  await db.$transaction(async (tx) => {
    await tx.game.update({ where: { id: gameId }, data: { finalVersionId: versionId } });
    await audit({ actorId: p!.id, eventId: g.eventId, action: "game.finalize", entity: "Game", entityId: gameId, meta: { versionId } }, tx);
  });
}

/** Organizatör onayı ile yayın; kesinleşmiş sürüm yoksa en son sürüm kesinleştirilir. */
export async function publishGame(p: Principal | null, gameId: string) {
  const g = await db.game.findUnique({ where: { id: gameId }, include: { versions: { orderBy: { version: "desc" }, take: 1 } } });
  if (!g) throw new AppError("NOT_FOUND", "Oyun bulunamadı.");
  authorize(p, "event.manage", g.eventId);
  const finalId = g.finalVersionId ?? g.versions[0]?.id;
  if (!finalId) throw new AppError("CONFLICT", "Teslim edilmiş sürüm yok.");
  await db.$transaction(async (tx) => {
    await tx.game.update({ where: { id: gameId }, data: { isPublished: true, publishedAt: new Date(), finalVersionId: finalId } });
    await audit({ actorId: p.id, eventId: g.eventId, action: "game.publish", entity: "Game", entityId: gameId }, tx);
  });
}

/** Kalıcı oyun sayfası: yayınlanmışsa herkese, değilse yalnızca takım ve organizatöre. */
export async function getGamePage(p: Principal | null, slug: string) {
  const g = await db.game.findUnique({
    where: { slug },
    include: {
      event: { select: { name: true, slug: true, year: true } },
      team: { select: { id: true, name: true } },
      screenshots: { orderBy: { order: "asc" }, select: { fileId: true } },
      credits: { select: { role: true, userId: true } },
      finalVersion: { select: { id: true, version: true, isHtml5: true, buildFileId: true } },
    },
  });
  if (!g) throw new AppError("NOT_FOUND", "Oyun bulunamadı.");
  if (!g.isPublished) {
    requireAuth(p);
    const member = await db.teamMember.findFirst({ where: { teamId: g.teamId, userId: p.id } });
    if (!member && !can(p, "event.manage", g.eventId) && !can(p, "jury.evaluate", g.eventId)) throw new AppError("NOT_FOUND", "Oyun bulunamadı.");
  }
  const names = await db.user.findMany({ where: { id: { in: g.credits.map((c) => c.userId) } }, select: { id: true, fullName: true } });
  return {
    ...g,
    credits: g.credits.map((c) => ({ role: c.role, name: names.find((n) => n.id === c.userId)?.fullName ?? "" })),
    // Tarayıcıda oynanmayan paket indirilebilir; yetkiyi /api/files ayrıca kontrol eder.
    buildFileId: g.finalVersion?.buildFileId ?? null,
    playUrl: g.finalVersion?.isHtml5 && g.finalVersion.buildFileId ? playUrl(g.finalVersion.id) : null,
  };
}

/** Herkese açık galeri: yalnızca yayınlanmış oyunlar, isteğe bağlı etkinlik/arama filtresi. */
export async function listPublishedGames(input: unknown) {
  const f = z.object({ event: z.string().trim().max(80).optional(), q: z.string().trim().max(80).optional() }).parse(input ?? {});
  return db.game.findMany({
    where: {
      isPublished: true,
      ...(f.event && { event: { slug: f.event } }),
      ...(f.q && { OR: [{ title: { contains: f.q, mode: "insensitive" } }, { genre: { contains: f.q, mode: "insensitive" } }] }),
    },
    orderBy: { publishedAt: "desc" },
    take: 60,
    select: { slug: true, title: true, genre: true, engine: true, coverFileId: true, event: { select: { name: true, year: true, slug: true } }, team: { select: { name: true } }, finalVersion: { select: { isHtml5: true } }, awards: { select: { rank: true, category: { select: { name: true } } } } },
  });
}

/** Organizatör oyun listesi: teslim/kesinleşme/yayın durumu. */
export async function eventGames(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  return db.game.findMany({
    where: { eventId }, orderBy: { title: "asc" },
    select: { id: true, slug: true, title: true, genre: true, isPublished: true, finalVersionId: true, team: { select: { name: true } }, _count: { select: { versions: true } } },
  });
}
