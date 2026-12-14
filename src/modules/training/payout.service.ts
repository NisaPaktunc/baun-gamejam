import { Prisma, type StaffRole } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";
import { loadSession } from "./access";
import { approveDurationSchema, correctionSchema, feeRateSchema, payoutStatusSchema } from "./training.schema";

type Tx = Prisma.TransactionClient;
const D = Prisma.Decimal;

/** Ücret = saatlik tarife × dakika / 60, kuruş hassasiyetinde (Decimal; float yok). */
export const calcAmount = (rate: Prisma.Decimal | number, minutes: number) => new D(rate).mul(minutes).div(60).toDecimalPlaces(2);

/** Tarife değişikliği yeni kayıt olarak eklenir; geçmiş tarifeler ve onaylı hakedişler değişmez. */
export async function setFeeRate(p: Principal | null, input: unknown) {
  const d = feeRateSchema.parse(input);
  authorize(p, "payout.manage", d.eventId);
  if (d.sessionId && !(await db.trainingSession.findFirst({ where: { id: d.sessionId, eventId: d.eventId } }))) throw new AppError("VALIDATION", "Eğitim bu etkinliğe ait değil.");
  return db.$transaction(async (tx) => {
    const r = await tx.feeRate.create({ data: d });
    await audit({ actorId: p.id, eventId: d.eventId, action: "fee.set", entity: "FeeRate", entityId: r.id, meta: { staffRole: d.staffRole, hourlyRate: d.hourlyRate } }, tx);
    return r;
  });
}

/** En özel tarife kazanır: kişi+eğitim > kişi > eğitim > etkinlik varsayılanı; her grupta en güncel. */
export async function resolveRate(tx: Tx, eventId: string, sessionId: string, userId: string, role: StaffRole) {
  const rates = await tx.feeRate.findMany({
    where: { eventId, staffRole: role, validFrom: { lte: new Date() }, AND: [{ OR: [{ userId }, { userId: null }] }, { OR: [{ sessionId }, { sessionId: null }] }] },
    orderBy: { validFrom: "desc" },
  });
  const rank = (r: (typeof rates)[number]) => (r.userId ? 2 : 0) + (r.sessionId ? 1 : 0);
  const best = rates.sort((a, b) => rank(b) - rank(a) || b.validFrom.getTime() - a.validFrom.getTime())[0];
  if (!best) throw new AppError("VALIDATION", "Bu rol için tanımlı ücret tarifesi yok.");
  return best.hourlyRate;
}

/** Organizatör gerçekleşen süreyi onaylar; her eğitmen için hakediş o anki tarifeyle hesaplanıp sabitlenir. */
export async function approveDuration(p: Principal | null, input: unknown) {
  const d = approveDurationSchema.parse(input);
  const s = await loadSession(d.sessionId);
  authorize(p, "payout.manage", s.eventId);
  if (s.approvedAt) throw new AppError("CONFLICT", "Süre zaten onaylandı; değişiklik için düzeltme kullanın.");
  return db.$transaction(async (tx) => {
    const r = await tx.trainingSession.updateMany({ where: { id: s.id, approvedAt: null }, data: { actualMinutes: d.actualMinutes, approvedAt: new Date(), approvedById: p.id } });
    if (r.count !== 1) throw new AppError("CONFLICT", "Süre zaten onaylandı.");
    for (const st of s.staff) {
      const rate = await resolveRate(tx, s.eventId, s.id, st.userId, st.role);
      await tx.payout.create({ data: { sessionId: s.id, userId: st.userId, staffRole: st.role, approvedMinutes: d.actualMinutes, rateSnapshot: rate, amount: calcAmount(rate, d.actualMinutes) } });
    }
    await audit({ actorId: p.id, eventId: s.eventId, action: "training.duration_approved", entity: "TrainingSession", entityId: s.id, meta: { minutes: d.actualMinutes } }, tx);
  });
}

/** Süre düzeltmesi: ödenmiş hakediş değiştirilemez; her düzeltme eski/yeni değer ve gerekçeyle kaydedilir. */
export async function correctPayout(p: Principal | null, input: unknown) {
  const d = correctionSchema.parse(input);
  const po = await db.payout.findUnique({ where: { id: d.payoutId }, include: { session: { select: { eventId: true } } } });
  if (!po) throw new AppError("NOT_FOUND", "Hakediş bulunamadı.");
  authorize(p, "payout.manage", po.session.eventId);
  if (po.status === "PAID") throw new AppError("CONFLICT", "Ödenmiş hakediş düzeltilemez.");
  const newAmount = calcAmount(po.rateSnapshot, d.newMinutes);
  await db.$transaction(async (tx) => {
    const r = await tx.payout.updateMany({ where: { id: po.id, status: po.status, approvedMinutes: po.approvedMinutes }, data: { approvedMinutes: d.newMinutes, amount: newAmount, status: "PENDING" } });
    if (r.count !== 1) throw new AppError("CONFLICT", "Hakediş değişti, sayfayı yenileyin.");
    await tx.payoutAdjustment.create({ data: { payoutId: po.id, oldMinutes: po.approvedMinutes, newMinutes: d.newMinutes, oldAmount: po.amount, newAmount, reason: d.reason, byId: p.id } });
    await audit({ actorId: p.id, eventId: po.session.eventId, action: "payout.correct", entity: "Payout", entityId: po.id, meta: { oldMinutes: po.approvedMinutes, newMinutes: d.newMinutes } }, tx);
  });
}

const NEXT: Record<string, string> = { PENDING: "APPROVED", APPROVED: "PAID" };

export async function setPayoutStatus(p: Principal | null, input: unknown) {
  const d = payoutStatusSchema.parse(input);
  const po = await db.payout.findUnique({ where: { id: d.payoutId }, include: { session: { select: { eventId: true } } } });
  if (!po) throw new AppError("NOT_FOUND", "Hakediş bulunamadı.");
  authorize(p, "payout.manage", po.session.eventId);
  if (NEXT[po.status] !== d.status) throw new AppError("CONFLICT", `${po.status} → ${d.status} geçişi yapılamaz.`);
  await db.$transaction(async (tx) => {
    const r = await tx.payout.updateMany({
      where: { id: po.id, status: po.status },
      data: { status: d.status, ...(d.status === "PAID" && { paidAt: d.paidAt ?? new Date(), paymentNote: d.note }) },
    });
    if (r.count !== 1) throw new AppError("CONFLICT", "Hakediş durumu değişti.");
    await audit({ actorId: p.id, eventId: po.session.eventId, action: `payout.${d.status.toLowerCase()}`, entity: "Payout", entityId: po.id }, tx);
  });
}

/** Eğitmen yalnızca kendi hakedişlerini görür (kabul testi 18). */
export async function myPayouts(p: Principal | null) {
  requireAuth(p);
  return db.payout.findMany({
    where: { userId: p.id },
    include: { session: { select: { title: true, startsAt: true, eventId: true } }, adjustments: { orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function getPayout(p: Principal | null, payoutId: string) {
  requireAuth(p);
  const po = await db.payout.findUnique({ where: { id: payoutId }, include: { session: { select: { eventId: true, title: true } }, adjustments: true } });
  if (!po || (po.userId !== p.id && !can(p, "payout.manage", po.session.eventId))) throw new AppError("NOT_FOUND", "Hakediş bulunamadı.");
  return po;
}

/** Kişi bazında toplam süre/hakediş ve etkinlik toplam eğitim maliyeti. */
export async function payoutReport(p: Principal | null, eventId: string) {
  authorize(p, "payout.manage", eventId);
  const rows = await db.payout.findMany({ where: { session: { eventId } }, include: { user: { select: { fullName: true } } } });
  const byUser = new Map<string, { name: string; minutes: number; total: Prisma.Decimal; paid: Prisma.Decimal }>();
  let total = new D(0);
  for (const r of rows) {
    const u = byUser.get(r.userId) ?? { name: r.user.fullName, minutes: 0, total: new D(0), paid: new D(0) };
    u.minutes += r.approvedMinutes;
    u.total = u.total.add(r.amount);
    if (r.status === "PAID") u.paid = u.paid.add(r.amount);
    byUser.set(r.userId, u);
    total = total.add(r.amount);
  }
  return { total, people: [...byUser.entries()].map(([userId, v]) => ({ userId, ...v })) };
}

export async function payoutReportCsv(p: Principal | null, eventId: string) {
  const r = await payoutReport(p, eventId);
  return toCsv([
    ["Ad Soyad", "Saat", "Toplam (TL)", "Ödenen (TL)"],
    ...r.people.map((x) => [x.name, (x.minutes / 60).toFixed(2), x.total.toFixed(2), x.paid.toFixed(2)]),
    ["TOPLAM", "", r.total.toFixed(2), ""],
  ]);
}

/** Hakediş ekranı (organizatör): tarifeler, süre onayı bekleyen oturumlar ve tüm hakedişler düzeltme geçmişiyle. */
export async function payoutBoard(p: Principal | null, eventId: string) {
  authorize(p, "payout.manage", eventId);
  const [rates, sessions, payouts, staff] = await Promise.all([
    db.feeRate.findMany({ where: { eventId }, orderBy: { validFrom: "desc" } }),
    db.trainingSession.findMany({ where: { eventId }, orderBy: { startsAt: "asc" }, select: { id: true, title: true, startsAt: true, plannedMinutes: true, actualMinutes: true, approvedAt: true, staff: { select: { role: true, userId: true } } } }),
    db.payout.findMany({ where: { session: { eventId } }, orderBy: [{ session: { startsAt: "asc" } }, { staffRole: "asc" }], include: { user: { select: { fullName: true } }, session: { select: { title: true } }, adjustments: { orderBy: { createdAt: "asc" } } } }),
    db.roleAssignment.findMany({ where: { eventId, role: { in: ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] } }, select: { user: { select: { id: true, fullName: true } } }, distinct: ["userId"] }),
  ]);
  const names = new Map(staff.map((s) => [s.user.id, s.user.fullName]));
  const titles = new Map(sessions.map((s) => [s.id, s.title]));
  const staffNames = new Map((await db.user.findMany({ where: { id: { in: sessions.flatMap((x) => x.staff.map((y) => y.userId)) } }, select: { id: true, fullName: true } })).map((u) => [u.id, u.fullName]));
  return {
    sessions: sessions.map((x) => ({ ...x, staffNames: x.staff.map((y) => staffNames.get(y.userId) ?? "—") })),
    rates: rates.map((r) => ({ ...r, hourlyRate: Number(r.hourlyRate), userName: r.userId ? names.get(r.userId) ?? "—" : null, sessionTitle: r.sessionId ? titles.get(r.sessionId) ?? "—" : null })),
    payouts: payouts.map((x) => ({ ...x, amount: Number(x.amount), rateSnapshot: Number(x.rateSnapshot), adjustments: x.adjustments.map((a) => ({ ...a, oldAmount: Number(a.oldAmount), newAmount: Number(a.newAmount) })) })),
    staff: staff.map((s) => s.user),
  };
}
