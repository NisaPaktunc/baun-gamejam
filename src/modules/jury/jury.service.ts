import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { sha256 } from "@/lib/crypto";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";
import { assertEventWritable } from "@/modules/event/event.service";

const id = z.string().cuid();

const criteriaSchema = z.object({
  eventId: id,
  criteria: z
    .array(z.object({ name: z.string().trim().min(2).max(80), weight: z.number().positive().max(100), minScore: z.number().int().min(0), maxScore: z.number().int().max(100) }))
    .min(1)
    .max(15)
    .refine((cs) => cs.every((c) => c.minScore < c.maxScore), "Puan aralığı hatalı")
    .refine((cs) => Math.abs(cs.reduce((s, c) => s + c.weight, 0) - 100) < 0.001, "Ağırlıkların toplamı 100 olmalı")
    .refine((cs) => new Set(cs.map((c) => c.name)).size === cs.length, "Kriter adları benzersiz olmalı"),
});

/** Dinamik kriterler; değerlendirme başladıktan sonra değiştirilemez (onaylı puanlar korunur). */
export async function setJuryCriteria(p: Principal | null, input: unknown) {
  const d = criteriaSchema.parse(input);
  authorize(p, "event.manage", d.eventId);
  await assertEventWritable(d.eventId);
  await db.$transaction(async (tx) => {
    if (await tx.juryEvaluation.count({ where: { game: { eventId: d.eventId } } })) throw new AppError("CONFLICT", "Değerlendirme başladıktan sonra kriterler değiştirilemez.");
    await tx.juryCriterion.deleteMany({ where: { eventId: d.eventId } });
    await tx.juryCriterion.createMany({ data: d.criteria.map((c, order) => ({ eventId: d.eventId, ...c, order })) });
    await audit({ actorId: p.id, eventId: d.eventId, action: "jury.criteria_set", entity: "Event", entityId: d.eventId }, tx);
  });
}

const evalSchema = z.object({
  gameId: id,
  scores: z.array(z.object({ criterionId: id, score: z.number() })).min(1),
  feedback: z.string().trim().max(5000).optional(),
  submit: z.boolean().default(false),
});

/**
 * Bağımsız değerlendirme: jüri yalnızca kendi kaydını (gameId + kendi id'si) yazar; başkasınınkine erişemez.
 * Taslak olarak kaydedilebilir; gönderildikten sonra kilitlenir (kabul testi 14).
 */
export async function saveEvaluation(p: Principal | null, input: unknown) {
  requireAuth(p);
  const d = evalSchema.parse(input);
  const g = await db.game.findUnique({ where: { id: d.gameId }, select: { eventId: true, finalVersionId: true, teamId: true } });
  if (!g) throw new AppError("NOT_FOUND", "Oyun bulunamadı.");
  authorize(p, "jury.evaluate", g.eventId);
  if (!g.finalVersionId) throw new AppError("CONFLICT", "Oyunun jüri sürümü kesinleşmedi.");
  await assertEventWritable(g.eventId);
  const results = await db.eventPhase.findUnique({ where: { eventId_type: { eventId: g.eventId, type: "RESULTS" } }, select: { startsAt: true } });
  if (results && new Date() >= results.startsAt) throw new AppError("CONFLICT", "Sonuçlar açıklandı; değerlendirme artık değiştirilemez.");
  const criteria = await db.juryCriterion.findMany({ where: { eventId: g.eventId } });
  for (const s of d.scores) {
    const c = criteria.find((x) => x.id === s.criterionId);
    if (!c) throw new AppError("VALIDATION", "Geçersiz kriter.");
    if (s.score < c.minScore || s.score > c.maxScore) throw new AppError("VALIDATION", `${c.name} puanı ${c.minScore}-${c.maxScore} arasında olmalı.`);
  }
  if (d.submit && new Set(d.scores.map((s) => s.criterionId)).size !== criteria.length) throw new AppError("VALIDATION", "Göndermeden önce tüm kriterleri puanlayın.");
  return db.$transaction(async (tx) => {
    const ev = await tx.juryEvaluation.upsert({ where: { gameId_juryId: { gameId: d.gameId, juryId: p.id } }, create: { gameId: d.gameId, juryId: p.id }, update: {} });
    // Koşullu kilit: yalnızca DRAFT güncellenebilir; eş zamanlı gönderimde de tek sonuç.
    const r = await tx.juryEvaluation.updateMany({
      where: { id: ev.id, status: "DRAFT" },
      data: { feedback: d.feedback, ...(d.submit && { status: "SUBMITTED", submittedAt: new Date() }) },
    });
    if (r.count !== 1) throw new AppError("CONFLICT", "Gönderilmiş değerlendirme değiştirilemez.");
    for (const s of d.scores)
      await tx.juryScore.upsert({ where: { evaluationId_criterionId: { evaluationId: ev.id, criterionId: s.criterionId } }, create: { evaluationId: ev.id, criterionId: s.criterionId, score: s.score }, update: { score: s.score } });
    if (d.submit) await audit({ actorId: p.id, eventId: g.eventId, action: "jury.submit", entity: "JuryEvaluation", entityId: ev.id }, tx);
    return { id: ev.id, status: d.submit ? "SUBMITTED" : "DRAFT" };
  });
}

export async function myEvaluation(p: Principal | null, gameId: string) {
  requireAuth(p);
  return db.juryEvaluation.findUnique({ where: { gameId_juryId: { gameId, juryId: p.id } }, include: { scores: true } });
}

/** Eksik değerlendirme takibi: atanan jüri × kesinleşmiş oyun matrisi. */
export async function missingEvaluations(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  const [jury, games, evals] = await Promise.all([
    db.roleAssignment.findMany({ where: { eventId, role: "JURY" }, select: { userId: true, user: { select: { fullName: true } } } }),
    db.game.findMany({ where: { eventId, finalVersionId: { not: null } }, select: { id: true, title: true } }),
    db.juryEvaluation.findMany({ where: { game: { eventId }, status: "SUBMITTED" }, select: { gameId: true, juryId: true } }),
  ]);
  const done = new Set(evals.map((e) => `${e.gameId}:${e.juryId}`));
  return jury.flatMap((j) => games.filter((g) => !done.has(`${g.id}:${j.userId}`)).map((g) => ({ juryId: j.userId, jury: j.user.fullName, gameId: g.id, game: g.title })));
}

/** Saf hesap: gönderilmiş değerlendirmelerin ağırlıklı ortalaması (0-100). */
export function weightedScore(criteria: { id: string; weight: number; minScore: number; maxScore: number }[], scores: { criterionId: string; score: number }[]) {
  let s = 0;
  for (const c of criteria) {
    const x = scores.find((y) => y.criterionId === c.id);
    if (x) s += (c.weight / 100) * ((x.score - c.minScore) / (c.maxScore - c.minScore)) * 100;
  }
  return s;
}

/**
 * Nihai puan ve sıralama. Eşitlik kuralı: (1) ilk kriterde yüksek ortalama, (2) daha erken kesinleşen teslim.
 * Yalnızca SUBMITTED değerlendirmeler sayılır.
 */
export async function computeResults(eventId: string) {
  const criteria = (await db.juryCriterion.findMany({ where: { eventId }, orderBy: { order: "asc" } })).map((c) => ({ ...c, weight: Number(c.weight) }));
  const games = await db.game.findMany({
    where: { eventId, finalVersionId: { not: null } },
    select: { id: true, title: true, slug: true, team: { select: { name: true } }, finalVersion: { select: { submittedAt: true } }, evaluations: { where: { status: "SUBMITTED" }, select: { scores: { select: { criterionId: true, score: true } } } } },
  });
  const rows = games.map((g) => {
    const per = g.evaluations.map((e) => weightedScore(criteria, e.scores.map((s) => ({ criterionId: s.criterionId, score: Number(s.score) }))));
    const first = criteria[0] ? g.evaluations.map((e) => Number(e.scores.find((s) => s.criterionId === criteria[0].id)?.score ?? 0)) : [];
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    return { gameId: g.id, title: g.title, slug: g.slug, team: g.team.name, evaluations: per.length, score: Math.round(avg(per) * 100) / 100, tie1: avg(first), tie2: g.finalVersion!.submittedAt.getTime() };
  });
  rows.sort((a, b) => b.score - a.score || b.tie1 - a.tie1 || a.tie2 - b.tie2);
  return rows.map(({ tie1: _a, tie2: _b, ...r }, i) => ({ rank: i + 1, ...r })); // eslint-disable-line @typescript-eslint/no-unused-vars
}

/** Sonuçlar RESULTS aşaması başlayınca herkese açılır; öncesinde yalnızca organizatör görür. */
export async function getResults(p: Principal | null, eventId: string, now = new Date()) {
  const phase = await db.eventPhase.findUnique({ where: { eventId_type: { eventId, type: "RESULTS" } } });
  const announced = !!phase && now >= phase.startsAt;
  if (!announced && !can(p, "event.manage", eventId)) throw new AppError("FORBIDDEN", "Sonuçlar henüz açıklanmadı.");
  const [ranking, awards, votes] = await Promise.all([
    computeResults(eventId),
    db.awardCategory.findMany({ where: { eventId }, orderBy: { order: "asc" }, include: { awards: { orderBy: { rank: "asc" }, include: { game: { select: { title: true, slug: true } } } } } }),
    voteCounts(eventId),
  ]);
  return { announced, ranking, awards, publicFavorite: votes[0] ?? null };
}

const awardSchema = z.object({ categoryId: id, gameId: id, rank: z.number().int().min(1).max(10) });

export async function assignAward(p: Principal | null, input: unknown) {
  const d = awardSchema.parse(input);
  const cat = await db.awardCategory.findUnique({ where: { id: d.categoryId } });
  if (!cat) throw new AppError("NOT_FOUND", "Kategori bulunamadı.");
  authorize(p, "event.manage", cat.eventId);
  await assertEventWritable(cat.eventId);
  if (!(await db.game.findFirst({ where: { id: d.gameId, eventId: cat.eventId } }))) throw new AppError("VALIDATION", "Oyun bu etkinliğe ait değil.");
  await db.$transaction(async (tx) => {
    await tx.award.deleteMany({ where: { categoryId: d.categoryId, rank: d.rank } });
    await tx.award.create({ data: d });
    await audit({ actorId: p.id, eventId: cat.eventId, action: "award.assign", entity: "Award", entityId: d.gameId, meta: { categoryId: d.categoryId, rank: d.rank } }, tx);
  });
}

// ───────────── Halkın favorisi ─────────────

/**
 * Giriş yapmış kullanıcı etkinlik başına tek oy verir (DB benzersizliği; eş zamanlı oylarda da tutarlı — kabul testi 24).
 * Takım üyesi kendi oyununa oy veremez; IP başına hız sınırı; sonuç açıklandıktan sonra oy alınmaz.
 */
export async function castVote(p: Principal | null, gameId: string, ip: string | null) {
  requireAuth(p);
  const g = await db.game.findUnique({ where: { id: gameId }, select: { eventId: true, teamId: true, isPublished: true } });
  if (!g?.isPublished) throw new AppError("NOT_FOUND", "Oyun bulunamadı.");
  const results = await db.eventPhase.findUnique({ where: { eventId_type: { eventId: g.eventId, type: "RESULTS" } } });
  if (results && new Date() >= results.startsAt) throw new AppError("CONFLICT", "Oylama kapandı.");
  if (await db.teamMember.findFirst({ where: { teamId: g.teamId, userId: p.id } })) throw new AppError("FORBIDDEN", "Kendi takımınızın oyununa oy veremezsiniz.");
  await rateLimit(`vote:${ip ?? "?"}`, 20, 3600);
  try {
    await db.publicVote.create({ data: { eventId: g.eventId, gameId, voterId: p.id, ipHash: sha256(`${ip ?? "?"}:${g.eventId}`) } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new AppError("CONFLICT", "Bu etkinlikte zaten oy kullandınız.");
    throw e;
  }
}

export async function voteCounts(eventId: string) {
  const rows = await db.publicVote.groupBy({ by: ["gameId"], where: { eventId }, _count: true, orderBy: { _count: { gameId: "desc" } } });
  return rows.map((r) => ({ gameId: r.gameId, votes: r._count }));
}

/** Jüri kuyruğu: jüri olduğu etkinliklerdeki kesinleşmiş oyunlar, kriterler ve yalnızca kendi değerlendirmeleri. */
export async function juryQueue(p: Principal | null) {
  requireAuth(p);
  const eventIds = p.roles.filter((r) => r.role === "JURY" && r.eventId).map((r) => r.eventId as string);
  if (!eventIds.length) return [];
  const events = await db.event.findMany({
    where: { id: { in: eventIds } },
    orderBy: { year: "desc" },
    select: {
      id: true, name: true,
      juryCriteria: { orderBy: { order: "asc" }, select: { id: true, name: true, weight: true, minScore: true, maxScore: true } },
      games: { where: { finalVersionId: { not: null } }, orderBy: { title: "asc" }, select: { id: true, slug: true, title: true, genre: true, team: { select: { name: true } } } },
    },
  });
  const evals = await db.juryEvaluation.findMany({ where: { juryId: p.id, game: { eventId: { in: eventIds } } }, select: { gameId: true, status: true, feedback: true, scores: { select: { criterionId: true, score: true } } } });
  const byGame = new Map(evals.map((e) => [e.gameId, e]));
  return events.map((e) => ({
    ...e,
    juryCriteria: e.juryCriteria.map((c) => ({ ...c, weight: Number(c.weight) })),
    games: e.games.map((g) => {
      const ev = byGame.get(g.id);
      return { ...g, status: ev?.status ?? null, feedback: ev?.feedback ?? "", scores: Object.fromEntries((ev?.scores ?? []).map((s) => [s.criterionId, Number(s.score)])) };
    }),
  }));
}

export async function juryCriteriaFor(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  const cs = await db.juryCriterion.findMany({ where: { eventId }, orderBy: { order: "asc" }, select: { name: true, weight: true, minScore: true, maxScore: true } });
  return cs.map((c) => ({ ...c, weight: Number(c.weight) }));
}

/** Çoklu ödül: etkinliğe yeni ödül kategorisi. */
export async function addAwardCategory(p: Principal | null, eventId: string, name: string) {
  authorize(p, "event.manage", eventId);
  await assertEventWritable(eventId);
  const n = z.string().trim().min(2).max(80).parse(name);
  const order = await db.awardCategory.count({ where: { eventId } });
  return db.awardCategory.create({ data: { eventId, name: n, order } });
}
