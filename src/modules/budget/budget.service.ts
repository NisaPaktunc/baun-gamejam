import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { authorize, type Principal } from "@/lib/authz";
import { payoutReport } from "@/modules/training/payout.service";

const id = z.string().cuid();
const D = Prisma.Decimal;

const entrySchema = z.object({
  eventId: id, type: z.enum(["INCOME", "EXPENSE"]), category: z.string().trim().min(2).max(60),
  amount: z.number().positive().max(1e9), date: z.coerce.date(), note: z.string().trim().max(500).optional(), sponsorId: id.optional(),
});

export async function addBudgetEntry(p: Principal | null, input: unknown) {
  const d = entrySchema.parse(input);
  authorize(p, "budget.manage", d.eventId);
  if (d.sponsorId && !(await db.sponsor.findFirst({ where: { id: d.sponsorId, eventId: d.eventId } }))) throw new AppError("VALIDATION", "Sponsor bu etkinliğe ait değil.");
  return db.$transaction(async (tx) => {
    const e = await tx.budgetEntry.create({ data: { ...d, amount: new D(d.amount.toFixed(2)) } });
    await audit({ actorId: p.id, eventId: d.eventId, action: "budget.entry", entity: "BudgetEntry", entityId: e.id, meta: { type: d.type, amount: d.amount } }, tx);
    return e;
  });
}

export async function removeBudgetEntry(p: Principal | null, eventId: string, entryId: string) {
  authorize(p, "budget.manage", eventId);
  const r = await db.budgetEntry.deleteMany({ where: { id: entryId, eventId } });
  if (!r.count) throw new AppError("NOT_FOUND", "Kayıt bulunamadı.");
  await audit({ actorId: p.id, eventId, action: "budget.entry_delete", entity: "BudgetEntry", entityId: entryId });
}

/** Etkinlik maliyet raporu: gelir (sponsor nakdi + gelir kayıtları), gider (kayıtlar + eğitmen hakedişleri). */
export async function budgetSummary(p: Principal | null, eventId: string) {
  authorize(p, "budget.manage", eventId);
  const [entries, sponsors, payouts] = await Promise.all([
    db.budgetEntry.findMany({ where: { eventId } }),
    db.sponsor.findMany({ where: { eventId }, select: { name: true, cashAmount: true, inKindNote: true, category: true } }),
    payoutReport(p, eventId),
  ]);
  const byCat: Record<string, { income: Prisma.Decimal; expense: Prisma.Decimal }> = {};
  let income = new D(0), expense = new D(0);
  for (const e of entries) {
    const c = (byCat[e.category] ??= { income: new D(0), expense: new D(0) });
    if (e.type === "INCOME") { c.income = c.income.add(e.amount); income = income.add(e.amount); }
    else { c.expense = c.expense.add(e.amount); expense = expense.add(e.amount); }
  }
  const sponsorCash = sponsors.reduce((s, x) => s.add(x.cashAmount ?? 0), new D(0));
  income = income.add(sponsorCash);
  const trainingCost = payouts.total;
  expense = expense.add(trainingCost);
  (byCat["Eğitmen ücretleri"] ??= { income: new D(0), expense: new D(0) }).expense = trainingCost;
  return { income, expense, balance: income.sub(expense), sponsorCash, trainingCost, inKind: sponsors.filter((s) => s.inKindNote).map((s) => ({ name: s.name, note: s.inKindNote })), byCategory: byCat };
}

export async function budgetCsv(p: Principal | null, eventId: string) {
  const s = await budgetSummary(p, eventId);
  return toCsv([
    ["Kategori", "Gelir (TL)", "Gider (TL)"],
    ...Object.entries(s.byCategory).map(([k, v]) => [k, v.income.toFixed(2), v.expense.toFixed(2)]),
    ["Sponsor nakdi", s.sponsorCash.toFixed(2), ""],
    ["TOPLAM", s.income.toFixed(2), s.expense.toFixed(2)],
    ["BAKİYE", s.balance.toFixed(2), ""],
  ]);
}

// ───────────── Envanter, alan, yemek, organizatör görevleri ─────────────

const invSchema = z.object({ eventId: id, name: z.string().trim().min(2).max(100), quantity: z.number().int().min(0).max(10000), assignedTeamId: id.nullable().optional(), location: z.string().trim().max(100).optional() });

export async function upsertInventory(p: Principal | null, input: unknown, itemId?: string) {
  const d = invSchema.parse(input);
  authorize(p, "budget.manage", d.eventId);
  if (d.assignedTeamId && !(await db.team.findFirst({ where: { id: d.assignedTeamId, eventId: d.eventId } }))) throw new AppError("VALIDATION", "Takım bu etkinliğe ait değil.");
  if (!itemId) return db.inventoryItem.create({ data: d });
  const r = await db.inventoryItem.updateMany({ where: { id: itemId, eventId: d.eventId }, data: d });
  if (!r.count) throw new AppError("NOT_FOUND", "Kayıt bulunamadı.");
}

const mealSchema = z.object({ eventId: id, date: z.coerce.date(), meal: z.string().trim().min(2).max(60), headcount: z.number().int().min(0).max(5000), note: z.string().trim().max(300).optional() });
export async function addMeal(p: Principal | null, input: unknown) {
  const d = mealSchema.parse(input);
  authorize(p, "budget.manage", d.eventId);
  return db.mealPlan.create({ data: d });
}

const taskSchema = z.object({ eventId: id, title: z.string().trim().min(2).max(200), assigneeId: id, dueAt: z.coerce.date().optional() });
/** Organizatörler arası görev dağılımı: atanan kişi o etkinliğin organizatörü olmalı. */
export async function addOrganizerTask(p: Principal | null, input: unknown) {
  const d = taskSchema.parse(input);
  authorize(p, "event.manage", d.eventId);
  if (!(await db.roleAssignment.findFirst({ where: { userId: d.assigneeId, role: "ORGANIZER", eventId: d.eventId } }))) throw new AppError("VALIDATION", "Görev yalnızca organizatöre atanabilir.");
  return db.organizerTask.create({ data: d });
}
export async function setOrganizerTaskStatus(p: Principal | null, eventId: string, taskId: string, status: "TODO" | "IN_PROGRESS" | "DONE") {
  authorize(p, "event.manage", eventId);
  const r = await db.organizerTask.updateMany({ where: { id: taskId, eventId }, data: { status } });
  if (!r.count) throw new AppError("NOT_FOUND", "Görev bulunamadı.");
}

export async function logistics(p: Principal | null, eventId: string) {
  authorize(p, "budget.manage", eventId);
  const [inventory, meals, tasks] = await Promise.all([
    db.inventoryItem.findMany({ where: { eventId }, orderBy: { name: "asc" } }),
    db.mealPlan.findMany({ where: { eventId }, orderBy: { date: "asc" } }),
    db.organizerTask.findMany({ where: { eventId }, orderBy: [{ status: "asc" }, { dueAt: "asc" }] }),
  ]);
  return { inventory, meals, tasks };
}

/** Bütçe ekranı: kayıt listesi ve seçim listeleri (sponsor, takım, organizatör). */
export async function budgetBoard(p: Principal | null, eventId: string) {
  authorize(p, "budget.manage", eventId);
  const [entries, sponsors, teams, organizers] = await Promise.all([
    db.budgetEntry.findMany({ where: { eventId }, orderBy: { date: "desc" }, include: { sponsor: { select: { name: true } } } }),
    db.sponsor.findMany({ where: { eventId }, select: { id: true, name: true } }),
    db.team.findMany({ where: { eventId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.roleAssignment.findMany({ where: { eventId, role: "ORGANIZER" }, select: { user: { select: { id: true, fullName: true } } } }),
  ]);
  return { entries: entries.map((e) => ({ ...e, amount: Number(e.amount) })), sponsors, teams, organizers: organizers.map((o) => o.user) };
}
