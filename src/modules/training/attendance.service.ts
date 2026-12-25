import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { randomToken, sha256 } from "@/lib/crypto";
import { can, hasRole, requireAuth, type Principal } from "@/lib/authz";
import { parseSettings } from "@/modules/event/event.service";
import { notifyUsers } from "@/modules/notify/notifications";
import { assertCanRunSession, loadSession } from "./access";
import { markSchema, qrCheckInSchema } from "./training.schema";
import { Prisma } from "@/generated/prisma/client";

const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Manuel yoklama; mevcut kayıt değişirse eski/yeni durum ve gerekçe geçmişe yazılır. */
export async function markAttendance(p: Principal | null, input: unknown) {
  const d = markSchema.parse(input);
  const s = await loadSession(d.sessionId);
  assertCanRunSession(p, s);
  if (!(await db.roleAssignment.findFirst({ where: { userId: d.userId, role: "PARTICIPANT", eventId: s.eventId } }))) throw new AppError("VALIDATION", "Kişi bu etkinliğin katılımcısı değil.");
  await db.$transaction(async (tx) => {
    const cur = await tx.attendance.findUnique({ where: { sessionId_userId: { sessionId: s.id, userId: d.userId } } });
    if (!cur) {
      await tx.attendance.create({ data: { sessionId: s.id, userId: d.userId, status: d.status, method: "MANUAL" } });
    } else if (cur.status !== d.status) {
      await tx.attendance.update({ where: { id: cur.id }, data: { status: d.status } });
      await tx.attendanceChange.create({ data: { attendanceId: cur.id, oldStatus: cur.status, newStatus: d.status, reason: d.reason, byId: p!.id } });
    }
    await audit({ actorId: p!.id, eventId: s.eventId, action: "attendance.mark", entity: "TrainingSession", entityId: s.id, meta: { userId: d.userId, status: d.status } }, tx);
  });
}

/** Süreli QR kodu: yalnızca özeti saklanır, süresi etkinlik ayarından gelir. */
export async function createQrCode(p: Principal | null, sessionId: string) {
  const s = await loadSession(sessionId);
  assertCanRunSession(p, s);
  const settings = parseSettings((await db.event.findUniqueOrThrow({ where: { id: s.eventId } })).settings);
  const code = randomToken(24);
  const expiresAt = new Date(Date.now() + settings.attendance.qrValiditySeconds * 1000);
  await db.attendanceCode.create({ data: { sessionId, codeHash: sha256(code), expiresAt, createdById: p!.id } });
  return { code, expiresAt };
}

/** QR ile yoklama: süresi dolmuş kod ve mükerrer kayıt reddedilir (kabul testleri 08, 09). */
export async function checkInWithQr(p: Principal | null, input: unknown) {
  requireAuth(p);
  const { code } = qrCheckInSchema.parse(input);
  const c = await db.attendanceCode.findUnique({ where: { codeHash: sha256(code) }, include: { session: { include: { event: true } } } });
  if (!c || c.expiresAt < new Date()) throw new AppError("VALIDATION", "Kodun süresi dolmuş veya geçersiz.");
  if (!hasRole(p, "PARTICIPANT", c.session.eventId)) throw new AppError("FORBIDDEN", "Bu eğitimin katılımcısı değilsiniz.");
  const settings = parseSettings(c.session.event.settings);
  const late = Date.now() > c.session.startsAt.getTime() + settings.attendance.lateAfterMinutes * 60_000;
  try {
    await db.attendance.create({ data: { sessionId: c.sessionId, userId: p.id, status: late ? "LATE" : "PRESENT", method: "QR" } });
  } catch (e) {
    if (isUnique(e)) throw new AppError("CONFLICT", "Bu eğitim için yoklamanız zaten alındı.");
    throw e;
  }
  return { status: late ? "LATE" : "PRESENT" };
}

/**
 * Devam oranı: (katıldı + geç) / (başlamış eğitimler − mazeretli). Koşul etkinlik ayarındaki eşikten gelir.
 * Kişi yalnızca kendi durumunu, organizatör herkesi görür.
 */
export async function attendanceSummary(p: Principal | null, eventId: string, userId?: string) {
  requireAuth(p);
  const target = userId ?? p.id;
  if (target !== p.id && !can(p, "attendance.manage", eventId)) throw new AppError("FORBIDDEN", "Başkasının devam durumunu göremezsiniz.");
  const settings = parseSettings((await db.event.findUniqueOrThrow({ where: { id: eventId } })).settings);
  const sessions = await db.trainingSession.findMany({ where: { eventId, startsAt: { lte: new Date() } }, select: { id: true } });
  const recs = await db.attendance.findMany({ where: { userId: target, sessionId: { in: sessions.map((s) => s.id) } }, select: { status: true } });
  const attended = recs.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const excused = recs.filter((r) => r.status === "EXCUSED").length;
  const denom = sessions.length - excused;
  const rate = denom <= 0 ? 100 : Math.round((attended / denom) * 1000) / 10;
  return {
    total: sessions.length, attended, late: recs.filter((r) => r.status === "LATE").length, excused,
    absent: sessions.length - attended - excused, rate,
    meetsRequirement: rate >= settings.attendance.minRatePercent,
    warning: rate < settings.attendance.warnBelowPercent,
  };
}

/** Eşiğin altına düşen katılımcıları bulur ve uyarı bildirimi gönderir. */
export async function sendAttendanceWarnings(p: Principal | null, eventId: string) {
  if (!can(p, "attendance.manage", eventId)) throw new AppError("FORBIDDEN", "Yetkiniz yok.");
  const participants = await db.roleAssignment.findMany({ where: { eventId, role: "PARTICIPANT" }, select: { userId: true } });
  const below: { userId: string; rate: number; meets: boolean }[] = [];
  for (const { userId } of participants) {
    const s = await attendanceSummary(p, eventId, userId);
    if (s.warning) below.push({ userId, rate: s.rate, meets: s.meetsRequirement });
  }
  await db.$transaction(async (tx) => {
    for (const b of below)
      await notifyUsers(tx, [b.userId], { type: "attendance.warning", title: "Devam uyarısı", body: `Devam oranınız %${b.rate}. ${b.meets ? "Eşiğe yaklaşıyorsunuz." : "Devam koşulunu şu an karşılamıyorsunuz."}`, link: "/panel/kamp" });
  });
  return below;
}

export async function attendanceHistory(p: Principal | null, sessionId: string) {
  const s = await loadSession(sessionId);
  assertCanRunSession(p, s);
  return db.attendance.findMany({ where: { sessionId }, include: { changes: { orderBy: { createdAt: "asc" } }, user: { select: { fullName: true } } } });
}
