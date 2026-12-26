import { z } from "zod";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";
import { AppError } from "@/lib/errors";
import { parseSettings } from "@/modules/event/event.service";

const count = <T extends string>(rows: { k: T | null; n: number }[]) => Object.fromEntries(rows.map((r) => [r.k ?? "-", r.n]));

const filterSchema = z.object({
  category: z.enum(["PROGRAMMER", "DESIGNER"]).optional().catch(undefined),
  grade: z.coerce.number().int().min(1).max(6).optional().catch(undefined),
  facultyId: z.string().cuid().optional().catch(undefined),
});

/** Rapor filtresi: geçersiz değer yok sayılır. Ekran, CSV ve PDF aynı filtreyi kullanır. */
export function applicationFilter(input: unknown) {
  const f = filterSchema.parse(input ?? {});
  return { category: f.category, grade: f.grade, ...(f.facultyId && { department: { facultyId: f.facultyId } }) };
}

/** Etkinlik paneli: başvuru dağılımları, tekrar başvuru, devam, eğitim saati, hakediş, teslim, jüri ilerlemesi. */
export async function eventDashboard(p: Principal | null, eventId: string, filter?: unknown) {
  authorize(p, "report.view", eventId);
  const event = await db.event.findUniqueOrThrow({ where: { id: eventId } });
  const s = parseSettings(event.settings);
  const appWhere = { eventId, ...applicationFilter(filter) };
  const [byStatus, byCategory, byGrade, byDept, apps, sessions, attendance, participants, payouts, teams, games, juryTotal, juryDone, budget, all, faculties] = await Promise.all([
    db.application.groupBy({ by: ["status"], where: appWhere, _count: true }),
    db.application.groupBy({ by: ["category"], where: appWhere, _count: true }),
    db.application.groupBy({ by: ["grade"], where: appWhere, _count: true }),
    db.application.groupBy({ by: ["departmentId"], where: appWhere, _count: true }),
    db.application.findMany({ where: appWhere, select: { studentNo: true } }),
    db.trainingSession.findMany({ where: { eventId }, select: { plannedMinutes: true, actualMinutes: true, startsAt: true } }),
    db.attendance.groupBy({ by: ["status"], where: { session: { eventId } }, _count: true }),
    db.roleAssignment.count({ where: { eventId, role: "PARTICIPANT" } }),
    db.payout.aggregate({ where: { session: { eventId } }, _sum: { amount: true } }),
    db.team.count({ where: { eventId } }),
    db.game.findMany({ where: { eventId }, select: { finalVersionId: true, isPublished: true } }),
    db.roleAssignment.count({ where: { eventId, role: "JURY" } }),
    db.juryEvaluation.count({ where: { game: { eventId }, status: "SUBMITTED" } }),
    db.budgetEntry.groupBy({ by: ["type"], where: { eventId }, _sum: { amount: true } }),
    db.application.count({ where: { eventId } }),
    db.faculty.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const depts = await db.department.findMany({ where: { id: { in: byDept.map((d) => d.departmentId) } }, select: { id: true, name: true, faculty: { select: { name: true } } } });
  const byFaculty: Record<string, number> = {};
  for (const d of byDept) { const f = depts.find((x) => x.id === d.departmentId)?.faculty.name ?? "-"; byFaculty[f] = (byFaculty[f] ?? 0) + d._count; }
  const repeat = await db.application.findMany({ where: { studentNo: { in: apps.map((a) => a.studentNo) }, eventId: { not: eventId } }, select: { studentNo: true }, distinct: ["studentNo"] });
  const attended = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").reduce((x, a) => x + a._count, 0);
  const pastSessions = sessions.filter((x) => x.startsAt <= new Date()).length;
  const finalized = games.filter((g) => g.finalVersionId).length;
  const f = filterSchema.parse(filter ?? {});
  const labels = [f.category && (f.category === "PROGRAMMER" ? "Yazılımcı" : "Tasarımcı"), f.grade && `${f.grade}. sınıf`, f.facultyId && (faculties.find((x) => x.id === f.facultyId)?.name ?? "Bilinmeyen fakülte")].filter((x): x is string => !!x);
  return {
    filter: { ...f, labels, faculties },
    applications: {
      all, total: apps.length,
      byStatus: count(byStatus.map((r) => ({ k: r.status, n: r._count }))),
      byCategory: count(byCategory.map((r) => ({ k: r.category, n: r._count }))),
      byGrade: count(byGrade.map((r) => ({ k: String(r.grade), n: r._count }))),
      byDepartment: Object.fromEntries(byDept.map((d) => [depts.find((x) => x.id === d.departmentId)?.name ?? "-", d._count])),
      byFaculty,
      repeatApplicants: repeat.length,
      quotas: s.quotas,
    },
    training: {
      sessions: sessions.length,
      plannedHours: sessions.reduce((x, y) => x + y.plannedMinutes, 0) / 60,
      actualHours: sessions.reduce((x, y) => x + (y.actualMinutes ?? 0), 0) / 60,
      averageAttendancePercent: participants && pastSessions ? Math.round((attended / (participants * pastSessions)) * 1000) / 10 : 0,
      payoutTotal: Number(payouts._sum.amount ?? 0),
    },
    jam: { teams, gamesSaved: games.length, finalized, published: games.filter((g) => g.isPublished).length },
    jury: { expected: juryTotal * finalized, submitted: juryDone },
    budget: Object.fromEntries(budget.map((b) => [b.type, Number(b._sum.amount ?? 0)])),
  };
}

/** Yıllar arası karşılaştırma (sistem geneli). */
/** Yıllar arası karşılaştırma: yönetici tüm etkinlikleri, organizatör yalnızca rapor yetkisi olduğu etkinlikleri görür. */
export async function yearComparison(p: Principal | null) {
  requireAuth(p);
  const global = can(p, "report.view");
  const ids = p.roles.filter((r) => r.eventId && can(p, "report.view", r.eventId)).map((r) => r.eventId as string);
  if (!global && !ids.length) throw new AppError("FORBIDDEN", "Bu işlem için yetkiniz yok.");
  const events = await db.event.findMany({
    where: global ? {} : { id: { in: ids } },
    orderBy: { year: "asc" },
    select: { name: true, year: true, _count: { select: { applications: true, teams: true, games: true, trainings: true } }, applications: { where: { status: "ACCEPTED" }, select: { id: true } } },
  });
  return events.map((e) => ({ name: e.name, year: e.year, applications: e._count.applications, accepted: e.applications.length, teams: e._count.teams, games: e._count.games, trainings: e._count.trainings }));
}

export async function dashboardCsv(p: Principal | null, eventId: string, filter?: unknown) {
  const d = await eventDashboard(p, eventId, filter);
  const rows: unknown[][] = [["Bölüm", "Anahtar", "Değer"]];
  if (d.filter.labels.length) rows.push(["Başvuru filtresi", d.filter.labels.join(", "), ""]);
  const add = (sec: string, obj: Record<string, unknown>) => Object.entries(obj).forEach(([k, v]) => rows.push([sec, k, typeof v === "object" ? JSON.stringify(v) : v]));
  add("Başvuru durumu", d.applications.byStatus);
  add("Kategori", d.applications.byCategory);
  add("Sınıf", d.applications.byGrade);
  add("Fakülte", d.applications.byFaculty);
  add("Bölüm", d.applications.byDepartment);
  add("Eğitim", d.training);
  add("Jam", d.jam);
  add("Jüri", d.jury);
  add("Bütçe", d.budget);
  rows.push(["Başvuru", "Tekrar başvuran", d.applications.repeatApplicants]);
  return toCsv(rows);
}

/** Etkinliğin denetim kaydı (organizatör). Kayıtlarda kişisel veri tutulmaz; yalnızca kimin neyi ne zaman yaptığı. */
export async function eventAuditLog(p: Principal | null, eventId: string, opts: { prefix?: string; take?: number } = {}) {
  authorize(p, "event.manage", eventId);
  const rows = await db.auditLog.findMany({
    where: { eventId, ...(opts.prefix && { action: { startsWith: opts.prefix } }) },
    orderBy: { createdAt: "desc" }, take: Math.min(opts.take ?? 100, 300),
    select: { id: true, actorId: true, action: true, entity: true, createdAt: true, meta: true },
  });
  const actors = await db.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x))] } }, select: { id: true, fullName: true } });
  const name = new Map(actors.map((a) => [a.id, a.fullName]));
  return rows.map((r) => ({ ...r, actor: r.actorId ? name.get(r.actorId) ?? "—" : "Sistem" }));
}
