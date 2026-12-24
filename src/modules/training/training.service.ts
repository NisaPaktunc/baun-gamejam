import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { authorize, hasRole, requireAuth, type Principal } from "@/lib/authz";
import { assertEventWritable } from "@/modules/event/event.service";
import { notifyEventRole } from "@/modules/notify/notifications";
import { assertCanRunSession, assertCanViewSession, isStaff, loadSession } from "./access";
import { answerSchema, feedbackSchema, materialSchema, questionSchema, sessionCreateSchema, sessionUpdateSchema } from "./training.schema";

type Tx = Prisma.TransactionClient;

async function syncStaff(tx: Tx, eventId: string, sessionId: string, staff: { userId: string; role: "INSTRUCTOR" | "ASSISTANT" }[]) {
  await tx.trainingStaff.deleteMany({ where: { sessionId, userId: { notIn: staff.map((s) => s.userId) } } });
  for (const s of staff) {
    await tx.trainingStaff.upsert({ where: { sessionId_userId: { sessionId, userId: s.userId } }, create: { sessionId, ...s }, update: { role: s.role } });
    const role = s.role === "INSTRUCTOR" ? "INSTRUCTOR" : "ASSISTANT_INSTRUCTOR";
    if (!(await tx.roleAssignment.findFirst({ where: { userId: s.userId, role, eventId } })))
      await tx.roleAssignment.create({ data: { userId: s.userId, role, eventId } });
  }
}

export async function createSession(p: Principal | null, input: unknown) {
  const { staff, ...d } = sessionCreateSchema.parse(input);
  authorize(p, "training.manage", d.eventId);
  await assertEventWritable(d.eventId);
  return db.$transaction(async (tx) => {
    const s = await tx.trainingSession.create({ data: d });
    await syncStaff(tx, d.eventId, s.id, staff);
    await audit({ actorId: p.id, eventId: d.eventId, action: "training.create", entity: "TrainingSession", entityId: s.id }, tx);
    return s;
  });
}

/** Program değişikliği katılımcılara ve eğitmenlere bildirilir. */
export async function updateSession(p: Principal | null, input: unknown) {
  const { sessionId, staff, ...d } = sessionUpdateSchema.parse(input);
  const s = await loadSession(sessionId);
  authorize(p, "training.manage", s.eventId);
  await assertEventWritable(s.eventId);
  // Onaylanan süre hakedişe dönüştü: görevli ve süre artık düzeltme kaydıyla değişir.
  const sameStaff = !staff || (staff.length === s.staff.length && staff.every((x) => s.staff.some((y) => y.userId === x.userId && y.role === x.role)));
  if (s.approvedAt && (!sameStaff || (d.plannedMinutes ?? s.plannedMinutes) !== s.plannedMinutes || (d.startsAt && +d.startsAt !== +s.startsAt))) throw new AppError("CONFLICT", "Süresi onaylanmış oturumun zamanı ve görevlileri değiştirilemez.");
  await db.$transaction(async (tx) => {
    await tx.trainingSession.update({ where: { id: sessionId }, data: d });
    if (staff) await syncStaff(tx, s.eventId, sessionId, staff);
    if ((d.startsAt && +d.startsAt !== +s.startsAt) || (d.location && d.location !== s.location)) {
      const n = { type: "training.changed", title: "Eğitim programı değişti", body: `"${d.title ?? s.title}" eğitiminin zamanı veya yeri güncellendi.` };
      await notifyEventRole(tx, s.eventId, ["PARTICIPANT"], { ...n, link: "/panel/kamp" });
      await notifyEventRole(tx, s.eventId, ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"], { ...n, link: "/panel/egitim" });
    }
    await audit({ actorId: p.id, eventId: s.eventId, action: "training.update", entity: "TrainingSession", entityId: sessionId, meta: { fields: Object.keys(d) } }, tx);
  });
}

export async function schedule(p: Principal | null, eventId: string) {
  requireAuth(p);
  if (!p.roles.some((r) => r.eventId === eventId || r.role === "SYSTEM_ADMIN")) throw new AppError("FORBIDDEN", "Bu etkinliğin programına erişiminiz yok.");
  return db.trainingSession.findMany({
    where: { eventId },
    orderBy: { startsAt: "asc" },
    select: { id: true, title: true, description: true, location: true, startsAt: true, plannedMinutes: true, approvedAt: true, staff: { select: { userId: true, role: true } } },
  });
}

export async function addMaterial(p: Principal | null, input: unknown) {
  const d = materialSchema.parse(input);
  const s = await loadSession(d.sessionId);
  assertCanRunSession(p, s);
  if (d.fileId && !(await db.fileObject.findFirst({ where: { id: d.fileId, ownerId: p!.id } }))) throw new AppError("VALIDATION", "Dosya geçersiz.");
  return db.trainingMaterial.create({ data: { ...d, uploaderId: p!.id } });
}

export async function removeMaterial(p: Principal | null, materialId: string) {
  const m = await db.trainingMaterial.findUnique({ where: { id: materialId } });
  if (!m) throw new AppError("NOT_FOUND", "Materyal bulunamadı.");
  assertCanRunSession(p, await loadSession(m.sessionId));
  await db.trainingMaterial.delete({ where: { id: m.id } });
}

export async function materials(p: Principal | null, sessionId: string) {
  assertCanViewSession(p, await loadSession(sessionId));
  return db.trainingMaterial.findMany({ where: { sessionId }, orderBy: { createdAt: "asc" } });
}

export async function askQuestion(p: Principal | null, input: unknown) {
  const d = questionSchema.parse(input);
  const s = await loadSession(d.sessionId);
  requireAuth(p);
  if (!hasRole(p, "PARTICIPANT", s.eventId)) throw new AppError("FORBIDDEN", "Yalnızca katılımcılar soru sorabilir.");
  return db.trainingQuestion.create({ data: { ...d, askerId: p.id } });
}

export async function answerQuestion(p: Principal | null, input: unknown) {
  const d = answerSchema.parse(input);
  const q = await db.trainingQuestion.findUnique({ where: { id: d.questionId } });
  if (!q) throw new AppError("NOT_FOUND", "Soru bulunamadı.");
  const s = await loadSession(q.sessionId);
  requireAuth(p);
  if (!isStaff(s, p.id)) throw new AppError("FORBIDDEN", "Yalnızca eğitmenler cevaplayabilir.");
  return db.trainingQuestion.update({ where: { id: q.id }, data: { answer: d.answer, answeredById: p.id, answeredAt: new Date() } });
}

export async function submitFeedback(p: Principal | null, input: unknown) {
  const d = feedbackSchema.parse(input);
  const s = await loadSession(d.sessionId);
  requireAuth(p);
  if (!hasRole(p, "PARTICIPANT", s.eventId)) throw new AppError("FORBIDDEN", "Yalnızca katılımcılar değerlendirebilir.");
  if (s.startsAt > new Date()) throw new AppError("CONFLICT", "Eğitim henüz başlamadı.");
  return db.trainingFeedback.upsert({
    where: { sessionId_userId: { sessionId: d.sessionId, userId: p.id } },
    create: { ...d, userId: p.id },
    update: { rating: d.rating, comment: d.comment },
  });
}

/** Eğitmen/yardımcının görevli olduğu oturumlar (yalnızca kendisi). */
export async function mySessions(p: Principal | null) {
  requireAuth(p);
  return db.trainingSession.findMany({
    where: { staff: { some: { userId: p.id } } },
    orderBy: { startsAt: "asc" },
    select: { id: true, title: true, location: true, startsAt: true, plannedMinutes: true, actualMinutes: true, approvedAt: true, event: { select: { name: true } } },
  });
}

/** Yoklama ekranı: oturum, katılımcı listesi ve mevcut durumları. Yetki: organizatör veya oturum görevlisi. */
export async function sessionRoster(p: Principal | null, sessionId: string) {
  const s = await loadSession(sessionId);
  assertCanRunSession(p, s);
  const [session, participants, records] = await Promise.all([
    db.trainingSession.findUniqueOrThrow({ where: { id: sessionId }, select: { id: true, eventId: true, title: true, location: true, startsAt: true, plannedMinutes: true, event: { select: { name: true } } } }),
    db.roleAssignment.findMany({ where: { eventId: s.eventId, role: "PARTICIPANT" }, select: { user: { select: { id: true, fullName: true } } }, orderBy: { user: { fullName: "asc" } } }),
    db.attendance.findMany({ where: { sessionId }, select: { userId: true, status: true, method: true } }),
  ]);
  const rec = new Map(records.map((r) => [r.userId, r]));
  return { session, roster: participants.map(({ user }) => ({ id: user.id, name: user.fullName, status: rec.get(user.id)?.status ?? null, method: rec.get(user.id)?.method ?? null })) };
}

/** Oturuma atanabilecek eğitim görevlileri (organizatör ekranı). */
export async function eventStaff(p: Principal | null, eventId: string) {
  authorize(p, "training.manage", eventId);
  return db.roleAssignment.findMany({ where: { eventId, role: { in: ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] } }, select: { role: true, user: { select: { id: true, fullName: true } } } });
}

/**
 * Katılımcının kamp görünümü: etkinlik programı, materyaller, soru-cevap, kendi yoklama ve değerlendirmesi.
 * Yalnızca katılımcı olduğu etkinlik; başkasının yoklaması/puanı dönmez, soru soranların yalnızca adı görünür.
 */
export async function campView(p: Principal | null, eventId: string) {
  requireAuth(p);
  if (!hasRole(p, "PARTICIPANT", eventId)) throw new AppError("FORBIDDEN", "Bu etkinliğin katılımcısı değilsiniz.");
  const sessions = await db.trainingSession.findMany({
    where: { eventId }, orderBy: { startsAt: "asc" },
    select: {
      id: true, title: true, description: true, location: true, startsAt: true, plannedMinutes: true,
      staff: { select: { userId: true, role: true } },
      materials: { orderBy: { createdAt: "asc" }, select: { id: true, title: true, kind: true, url: true, fileId: true } },
      questions: { orderBy: { createdAt: "asc" }, select: { id: true, body: true, answer: true, askerId: true, answeredAt: true } },
      attendances: { where: { userId: p.id }, select: { status: true, method: true } },
      feedbacks: { where: { userId: p.id }, select: { rating: true, comment: true } },
    },
  });
  const ids = [...new Set(sessions.flatMap((s) => [...s.staff.map((x) => x.userId), ...s.questions.map((q) => q.askerId)]))];
  const names = new Map((await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true } })).map((u) => [u.id, u.fullName]));
  return sessions.map(({ staff, questions, attendances, feedbacks, ...s }) => ({
    ...s,
    staff: staff.map((x) => ({ name: names.get(x.userId) ?? "—", role: x.role })),
    questions: questions.map((q) => ({ id: q.id, body: q.body, answer: q.answer, mine: q.askerId === p.id, asker: (names.get(q.askerId) ?? "Katılımcı").split(" ")[0] })),
    myAttendance: attendances[0] ?? null,
    myFeedback: feedbacks[0] ?? null,
  }));
}

/** Eğitmen oturum ekranı: materyaller, sorular ve değerlendirme özeti (isimsiz). */
export async function sessionInsights(p: Principal | null, sessionId: string) {
  const s = await loadSession(sessionId);
  assertCanRunSession(p, s);
  const [materials, questions, fb] = await Promise.all([
    db.trainingMaterial.findMany({ where: { sessionId }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, kind: true, url: true, fileId: true } }),
    db.trainingQuestion.findMany({ where: { sessionId }, orderBy: { createdAt: "asc" }, select: { id: true, body: true, answer: true, askerId: true } }),
    db.trainingFeedback.findMany({ where: { sessionId }, select: { rating: true, comment: true } }),
  ]);
  const names = new Map((await db.user.findMany({ where: { id: { in: questions.map((q) => q.askerId) } }, select: { id: true, fullName: true } })).map((u) => [u.id, u.fullName.split(" ")[0]]));
  return {
    materials,
    questions: questions.map((q) => ({ id: q.id, body: q.body, answer: q.answer, asker: names.get(q.askerId) ?? "Katılımcı" })),
    feedback: { count: fb.length, average: fb.length ? Math.round((fb.reduce((a, f) => a + f.rating, 0) / fb.length) * 10) / 10 : null, comments: fb.map((f) => f.comment).filter((c): c is string => !!c) },
  };
}
