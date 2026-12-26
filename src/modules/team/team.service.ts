import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";
import { assertEventWritable, parseSettings } from "@/modules/event/event.service";
import { notifyUsers } from "@/modules/notify/notifications";
import { buildTeams, type Person } from "./team-builder";
import { ARCHETYPES, type ArchetypeKey } from "./archetypes";

const archetypeOrNull = (k: string | null) => (k && k in ARCHETYPES ? (k as ArchetypeKey) : null);

const id = z.string().cuid();

/** Takıma girecekler: katılımı onaylanmış (PARTICIPANT rolü olan) ve kabul edilmiş başvurusu bulunanlar. */
async function eligible(eventId: string): Promise<Person[]> {
  const rows = await db.application.findMany({
    where: { eventId, status: "ACCEPTED", invitation: { status: "CONFIRMED" }, user: { roles: { some: { eventId, role: "PARTICIPANT" } } } },
    select: { userId: true, category: true, fullName: true, flexibleRole: true, skillLevel: true, primaryArchetype: true, secondaryArchetype: true, teamFitConsentAt: true },
  });
  // Karakterler yalnızca açık rıza verildiyse kullanılır.
  return rows.map((a) => ({
    userId: a.userId, category: a.category, name: a.fullName, flexible: a.flexibleRole, level: a.skillLevel,
    primary: a.teamFitConsentAt ? archetypeOrNull(a.primaryArchetype) : null,
    secondary: a.teamFitConsentAt ? archetypeOrNull(a.secondaryArchetype) : null,
  }));
}

async function assertBeforeJam(eventId: string) {
  await assertEventWritable(eventId);
  const jam = await db.eventPhase.findUnique({ where: { eventId_type: { eventId, type: "JAM" } } });
  if (jam && new Date() >= jam.startsAt) throw new AppError("CONFLICT", "Jam başladıktan sonra takımlar yeniden oluşturulamaz.");
}

/** Ön izleme: kurallara göre dağıtım üretir ve geçmişe (uygulanmamış) kaydeder. */
export async function previewTeams(p: Principal | null, eventId: string, seed: string = randomUUID()) {
  authorize(p, "team.manage", eventId);
  const settings = parseSettings((await db.event.findUniqueOrThrow({ where: { id: eventId } })).settings);
  const r = buildTeams(await eligible(eventId), settings.teams, seed);
  if (!r.ok) throw new AppError("CONFLICT", r.error);
  const snapshot = r.teams.map((t) => t.map((m) => ({ userId: m.userId, category: m.category })));
  return db.teamGeneration.create({ data: { eventId, seed, snapshot, insights: r.insights as unknown as Prisma.InputJsonValue, createdById: p.id } });
}

/** Ön izlemeyi uygular: mevcut takımlar silinip yeniden kurulur (yalnızca Jam öncesi). */
export async function applyGeneration(p: Principal | null, generationId: string, reason?: string) {
  requireAuth(p);
  const g = await db.teamGeneration.findUnique({ where: { id: generationId } });
  if (!g) throw new AppError("NOT_FOUND", "Oluşturma kaydı bulunamadı.");
  authorize(p, "team.manage", g.eventId);
  await assertBeforeJam(g.eventId);
  const teams = g.snapshot as unknown as Person[][];
  const current = new Set((await eligible(g.eventId)).map((x) => x.userId));
  if (teams.flat().some((m) => !current.has(m.userId))) throw new AppError("CONFLICT", "Ön izlemeden sonra katılımcı listesi değişti. Yeni bir ön izleme oluşturun.");
  await db.$transaction(async (tx) => {
    const had = await tx.team.count({ where: { eventId: g.eventId } });
    if (had && !reason) throw new AppError("VALIDATION", "Yeniden oluşturma için gerekçe girin.");
    await tx.team.deleteMany({ where: { eventId: g.eventId } });
    for (const [i, members] of teams.entries())
      await tx.team.create({ data: { eventId: g.eventId, name: `Takım ${i + 1}`, members: { create: members.map((m) => ({ eventId: g.eventId, userId: m.userId, category: m.category })) } } });
    await tx.teamGeneration.update({ where: { id: g.id }, data: { applied: true, reason } });
    await notifyUsers(tx, teams.flat().map((m) => m.userId), { type: "team.assigned", title: "Takımın belli oldu", body: "Takım çalışma alanına göz at.", link: "/panel/takim" });
    await audit({ actorId: p.id, eventId: g.eventId, action: had ? "team.regenerate" : "team.generate", entity: "TeamGeneration", entityId: g.id, meta: reason ? { reason } : undefined }, tx);
  });
}

const moveSchema = z.object({ eventId: id, userId: id, toTeamId: id, reason: z.string().trim().min(5).max(500) });

/** Gerekçeli manuel değişiklik. */
export async function moveMember(p: Principal | null, input: unknown) {
  const d = moveSchema.parse(input);
  authorize(p, "team.manage", d.eventId);
  await assertEventWritable(d.eventId);
  await db.$transaction(async (tx) => {
    const to = await tx.team.findFirst({ where: { id: d.toTeamId, eventId: d.eventId } });
    if (!to) throw new AppError("NOT_FOUND", "Takım bulunamadı.");
    const r = await tx.teamMember.updateMany({ where: { eventId: d.eventId, userId: d.userId }, data: { teamId: to.id } });
    if (r.count !== 1) throw new AppError("NOT_FOUND", "Üye bulunamadı.");
    await audit({ actorId: p.id, eventId: d.eventId, action: "team.move", entity: "Team", entityId: to.id, meta: { userId: d.userId, reason: d.reason } }, tx);
  });
}

const leaveSchema = z.object({ eventId: id, userId: id, reason: z.string().trim().min(5).max(500) });

/**
 * Katılımcı ayrıldığında: takımdan çıkarılır ve etkinlik katılımcı rolü kaldırılır.
 * Takım alanı yetkisi üyelikten türediği için erişim anında kesilir (kabul testi 12).
 */
export async function removeParticipant(p: Principal | null, input: unknown) {
  const d = leaveSchema.parse(input);
  authorize(p, "team.manage", d.eventId);
  await assertEventWritable(d.eventId);
  await db.$transaction(async (tx) => {
    await tx.teamTask.updateMany({ where: { team: { eventId: d.eventId }, assigneeId: d.userId }, data: { assigneeId: null } });
    await tx.teamMember.deleteMany({ where: { eventId: d.eventId, userId: d.userId } });
    await tx.roleAssignment.deleteMany({ where: { eventId: d.eventId, userId: d.userId, role: "PARTICIPANT" } });
    await tx.application.updateMany({ where: { eventId: d.eventId, userId: d.userId }, data: { status: "WITHDRAWN" } });
    await audit({ actorId: p.id, eventId: d.eventId, action: "team.member_left", entity: "User", entityId: d.userId, meta: { reason: d.reason } }, tx);
  });
}

/** Takım alanı erişimi: üye, organizatör veya etkinliğin eğitmenleri (destek için). */
export async function assertTeamAccess(p: Principal | null, teamId: string, write = false) {
  requireAuth(p);
  const t = await db.team.findUnique({ where: { id: teamId }, select: { id: true, eventId: true } });
  if (!t) throw new AppError("NOT_FOUND", "Takım bulunamadı.");
  const member = await db.teamMember.findFirst({ where: { teamId, userId: p.id } });
  if (member) return { team: t, member: true };
  if (!write && (can(p, "team.manage", t.eventId) || can(p, "training.teach", t.eventId))) return { team: t, member: false };
  throw new AppError("FORBIDDEN", "Bu takımın alanına erişiminiz yok.");
}

const profileSchema = z.object({
  teamId: id,
  name: z.string().trim().min(2).max(60).optional(),
  profile: z.string().trim().max(1000).nullable().optional(),
  repoUrl: z.string().url().max(300).refine((u) => u.startsWith("https://github.com/"), "GitHub depo bağlantısı girin").nullable().optional(),
  logoFileId: id.optional(),
});

export async function updateTeamProfile(p: Principal | null, input: unknown) {
  const { teamId, ...d } = profileSchema.parse(input);
  await assertTeamAccess(p, teamId, true);
  if (d.logoFileId && !(await db.fileObject.findFirst({ where: { id: d.logoFileId, ownerId: p!.id, visibility: "PUBLIC" } }))) throw new AppError("VALIDATION", "Logo geçersiz.");
  try {
    return await db.team.update({ where: { id: teamId }, data: d });
  } catch (e) {
    if ((e as Prisma.PrismaClientKnownRequestError).code === "P2002") throw new AppError("CONFLICT", "Bu takım adı kullanımda.");
    throw e;
  }
}

const workspaceSchema = z.object({ eventId: id, teamId: id, workspace: z.string().trim().min(2).max(100).nullable() });

/** Organizatör takıma çalışma alanı ayırır (boş bırakılırsa kaldırır); aynı alan iki takıma verilemez, takım bilgilendirilir. */
export async function assignWorkspace(p: Principal | null, input: unknown) {
  const d = workspaceSchema.parse(input);
  authorize(p, "team.manage", d.eventId);
  await assertEventWritable(d.eventId);
  try {
    await db.$transaction(async (tx) => {
      const r = await tx.team.updateMany({ where: { id: d.teamId, eventId: d.eventId }, data: { workspace: d.workspace } });
      if (!r.count) throw new AppError("NOT_FOUND", "Takım bulunamadı.");
      const members = await tx.teamMember.findMany({ where: { teamId: d.teamId }, select: { userId: true } });
      await notifyUsers(tx, members.map((m) => m.userId), { type: "team.workspace", title: "Çalışma alanınız güncellendi", body: d.workspace ? `Takımınızın yeri: ${d.workspace}` : "Takımınızın çalışma alanı kaldırıldı.", link: "/panel/takim" });
      await audit({ actorId: p.id, eventId: d.eventId, action: "team.workspace", entity: "Team", entityId: d.teamId, meta: { workspace: d.workspace } }, tx);
    });
  } catch (e) {
    if ((e as Prisma.PrismaClientKnownRequestError).code === "P2002") throw new AppError("CONFLICT", "Bu alan başka bir takıma ayrılmış.");
    throw e;
  }
}

export async function myTeam(p: Principal | null, eventId: string) {
  requireAuth(p);
  const m = await db.teamMember.findUnique({ where: { eventId_userId: { eventId, userId: p.id } } });
  if (!m) return null;
  return db.team.findUnique({
    where: { id: m.teamId },
    include: { members: { select: { userId: true, category: true, user: { select: { fullName: true } } } }, game: { select: { id: true, slug: true, title: true } } },
  });
}

export async function generationHistory(p: Principal | null, eventId: string) {
  authorize(p, "team.manage", eventId);
  return db.teamGeneration.findMany({ where: { eventId }, orderBy: { createdAt: "desc" }, select: { id: true, seed: true, applied: true, reason: true, createdAt: true, snapshot: true } });
}

/** Kullanıcının yayındaki etkinlikteki takımı (yoksa null). Hedef kullanıcı istemciden alınmaz. */
export async function myActiveTeamId(p: Principal | null) {
  requireAuth(p);
  const m = await db.teamMember.findFirst({ where: { userId: p.id, team: { event: { status: "PUBLISHED" } } }, orderBy: { joinedAt: "desc" }, select: { teamId: true, eventId: true } });
  return m;
}

/** Organizatör takım ekranı: takımlar, üyeler ve son (uygulanmamış) ön izleme; isimler yalnızca yetkiliye. */
export async function teamBoard(p: Principal | null, eventId: string) {
  authorize(p, "team.manage", eventId);
  const [teams, preview] = await Promise.all([
    db.team.findMany({ where: { eventId }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, workspace: true, members: { select: { userId: true, category: true, user: { select: { fullName: true } } } } } }),
    db.teamGeneration.findFirst({ where: { eventId, applied: false }, orderBy: { createdAt: "desc" }, select: { id: true, createdAt: true, snapshot: true, insights: true } }),
  ]);
  type Row = { userId: string; category: string; name: string; level: string | null; primary: string | null; secondary: string | null; flexible: boolean };
  let previewTeamsNamed: Row[][] = [];
  if (preview) {
    const snap = preview.snapshot as unknown as { userId: string; category: string }[][];
    const apps = await db.application.findMany({
      where: { eventId, userId: { in: snap.flat().map((m) => m.userId) } },
      select: { userId: true, fullName: true, skillLevel: true, primaryArchetype: true, secondaryArchetype: true, teamFitConsentAt: true, flexibleRole: true },
    });
    previewTeamsNamed = snap.map((t) => t.map((m) => {
      const a = apps.find((x) => x.userId === m.userId);
      return { ...m, name: a?.fullName ?? "-", level: a?.skillLevel ?? null, flexible: !!a?.flexibleRole,
        primary: a?.teamFitConsentAt ? archetypeOrNull(a.primaryArchetype) : null, secondary: a?.teamFitConsentAt ? archetypeOrNull(a.secondaryArchetype) : null };
    }));
  }
  const insights = (preview?.insights ?? []) as unknown as { score: number; reasons: string[] }[];
  return { teams, preview: preview && { id: preview.id, createdAt: preview.createdAt, teams: previewTeamsNamed, insights } };
}
