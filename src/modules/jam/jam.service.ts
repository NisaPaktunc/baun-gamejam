import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";
import { assertTeamAccess } from "@/modules/team/team.service";
import { assertEventWritable } from "@/modules/event/event.service";
import { notifyEventRole } from "@/modules/notify/notifications";

const id = z.string().cuid();

const themeSchema = z.object({ eventId: id, theme: z.string().trim().min(2).max(200), revealAt: z.coerce.date(), submissionEnd: z.coerce.date() })
  .refine((t) => t.revealAt < t.submissionEnd, "Teslim bitişi açıklamadan sonra olmalı");

export async function setJamTheme(p: Principal | null, input: unknown) {
  const d = themeSchema.parse(input);
  authorize(p, "event.manage", d.eventId);
  await assertEventWritable(d.eventId);
  await db.$transaction(async (tx) => {
    await tx.jamTheme.upsert({ where: { eventId: d.eventId }, create: d, update: { theme: d.theme, revealAt: d.revealAt, submissionEnd: d.submissionEnd } });
    await audit({ actorId: p.id, eventId: d.eventId, action: "jam.theme_set", entity: "JamTheme", entityId: d.eventId }, tx);
  });
}

/**
 * Tema yalnızca açıklama zamanı geldiğinde döner (otomatik açıklama). Öncesinde organizatör dışında hiç kimse
 * metne ulaşamaz; sorgu tema alanını hiç seçmez (kabul testi 11).
 */
export async function getJamInfo(p: Principal | null, eventId: string, now = new Date()) {
  const t = await db.jamTheme.findUnique({ where: { eventId }, select: { revealAt: true, submissionEnd: true, extendedUntil: true } });
  if (!t) throw new AppError("NOT_FOUND", "Jam bilgisi yok.");
  const revealed = now >= t.revealAt || can(p, "event.manage", eventId);
  const theme = revealed ? (await db.jamTheme.findUniqueOrThrow({ where: { eventId }, select: { theme: true } })).theme : null;
  return { ...t, deadline: t.extendedUntil ?? t.submissionEnd, revealed: now >= t.revealAt, theme };
}

export async function extendJam(p: Principal | null, eventId: string, until: Date, reason: string) {
  authorize(p, "event.manage", eventId);
  await assertEventWritable(eventId);
  const t = await db.jamTheme.findUnique({ where: { eventId } });
  if (!t) throw new AppError("NOT_FOUND", "Jam bilgisi yok.");
  if (until <= (t.extendedUntil ?? t.submissionEnd)) throw new AppError("VALIDATION", "Yeni bitiş mevcut bitişten sonra olmalı.");
  await db.$transaction(async (tx) => {
    await tx.jamTheme.update({ where: { eventId }, data: { extendedUntil: until } });
    await notifyEventRole(tx, eventId, ["PARTICIPANT"], { type: "jam.extended", title: "Teslim süresi uzatıldı", body: `Yeni bitiş: ${until.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}`, link: "/panel/takim" });
    await audit({ actorId: p.id, eventId, action: "jam.extend", entity: "JamTheme", entityId: eventId, meta: { until: until.toISOString(), reason } }, tx);
  });
}

export async function jamDeadline(eventId: string) {
  const t = await db.jamTheme.findUnique({ where: { eventId } });
  if (!t) throw new AppError("CONFLICT", "Jam henüz tanımlanmadı.");
  return { start: t.revealAt, end: t.extendedUntil ?? t.submissionEnd };
}

// ───────────── Takım çalışma alanı ─────────────

const taskSchema = z.object({ teamId: id, title: z.string().trim().min(2).max(200), assigneeId: id.optional() });
const taskUpdateSchema = z.object({ teamId: id, taskId: id, status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(), assigneeId: id.nullable().optional() });

async function assertMemberOf(teamId: string, userId?: string | null) {
  if (userId && !(await db.teamMember.findFirst({ where: { teamId, userId } }))) throw new AppError("VALIDATION", "Görev yalnızca takım üyesine atanabilir.");
}

export async function createTask(p: Principal | null, input: unknown) {
  const d = taskSchema.parse(input);
  await assertTeamAccess(p, d.teamId, true);
  await assertMemberOf(d.teamId, d.assigneeId);
  return db.teamTask.create({ data: d });
}

export async function updateTask(p: Principal | null, input: unknown) {
  const { teamId, taskId, ...d } = taskUpdateSchema.parse(input);
  await assertTeamAccess(p, teamId, true);
  await assertMemberOf(teamId, d.assigneeId);
  const r = await db.teamTask.updateMany({ where: { id: taskId, teamId }, data: d });
  if (r.count !== 1) throw new AppError("NOT_FOUND", "Görev bulunamadı.");
}

export async function postDevlog(p: Principal | null, teamId: string, body: string) {
  await assertTeamAccess(p, teamId, true);
  const text = z.string().trim().min(3).max(5000).parse(body);
  return db.devlog.create({ data: { teamId, authorId: p!.id, body: text } });
}

export async function openTicket(p: Principal | null, teamId: string, body: string) {
  const { team } = await assertTeamAccess(p, teamId, true);
  const t = await db.supportTicket.create({ data: { teamId, openerId: p!.id, body: z.string().trim().min(5).max(2000).parse(body) } });
  await db.$transaction((tx) => notifyEventRole(tx, team.eventId, ["INSTRUCTOR", "ASSISTANT_INSTRUCTOR"], { type: "ticket.opened", title: "Yeni destek talebi", body: "Bir takım yardım istiyor.", link: "/panel/egitim" }));
  return t;
}

/** Destek talebini eğitmen/yardımcı veya organizatör üstlenir ve kapatır. */
export async function updateTicket(p: Principal | null, ticketId: string, status: "IN_PROGRESS" | "RESOLVED") {
  requireAuth(p);
  const t = await db.supportTicket.findUnique({ where: { id: ticketId }, include: { team: { select: { eventId: true } } } });
  if (!t) throw new AppError("NOT_FOUND", "Talep bulunamadı.");
  if (!can(p, "training.teach", t.team.eventId) && !can(p, "team.manage", t.team.eventId)) throw new AppError("FORBIDDEN", "Yetkiniz yok.");
  return db.supportTicket.update({ where: { id: ticketId }, data: { status, assigneeId: t.assigneeId ?? p.id } });
}

export async function workspace(p: Principal | null, teamId: string) {
  const { team } = await assertTeamAccess(p, teamId);
  const equipment = await db.inventoryItem.findMany({ where: { eventId: team.eventId, assignedTeamId: teamId }, orderBy: { name: "asc" }, select: { id: true, name: true, quantity: true, location: true } });
  const t = await db.team.findUnique({
    where: { id: teamId },
    include: {
      members: { select: { userId: true, category: true, user: { select: { fullName: true } } } },
      tasks: { orderBy: { createdAt: "asc" } },
      devlogs: { orderBy: { createdAt: "desc" }, take: 50 },
      tickets: { orderBy: { createdAt: "desc" } },
      game: { include: { screenshots: { orderBy: { order: "asc" }, select: { fileId: true } }, credits: { select: { userId: true, role: true } }, versions: { orderBy: { version: "desc" }, select: { id: true, version: true, submittedAt: true, isHtml5: true } } } },
    },
  });
  return t && { ...t, equipment };
}

/** Organizatör izleme ekranı: takım başına görev, devlog, teslim ve açık talep durumu. */
export async function jamOverview(p: Principal | null, eventId: string) {
  authorize(p, "team.manage", eventId);
  const teams = await db.team.findMany({
    where: { eventId },
    select: {
      id: true, name: true, repoUrl: true,
      _count: { select: { members: true, devlogs: true } },
      tasks: { select: { status: true } },
      tickets: { where: { status: { not: "RESOLVED" } }, select: { id: true } },
      game: { select: { title: true, finalVersionId: true, _count: { select: { versions: true } } } },
    },
    orderBy: { name: "asc" },
  });
  return teams.map((t) => ({
    id: t.id, name: t.name, repoUrl: t.repoUrl, members: t._count.members, devlogs: t._count.devlogs,
    tasksDone: t.tasks.filter((x) => x.status === "DONE").length, tasksTotal: t.tasks.length, openTickets: t.tickets.length,
    submitted: !!t.game?._count.versions, finalized: !!t.game?.finalVersionId, versions: t.game?._count.versions ?? 0,
  }));
}

/** Destek talepleri (mentor çağrısı): organizatör ve eğitmenler görür; açık olanlar önce. */
export async function eventTickets(p: Principal | null, eventId: string) {
  requireAuth(p);
  if (!can(p, "team.manage", eventId) && !can(p, "training.teach", eventId)) throw new AppError("FORBIDDEN", "Yetkiniz yok.");
  const rows = await db.supportTicket.findMany({ where: { team: { eventId } }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 100, select: { id: true, body: true, status: true, createdAt: true, assigneeId: true, team: { select: { name: true } } } });
  const users = await db.user.findMany({ where: { id: { in: rows.map((r) => r.assigneeId).filter((x): x is string => !!x) } }, select: { id: true, fullName: true } });
  return rows.map((r) => ({ ...r, assignee: users.find((u) => u.id === r.assigneeId)?.fullName ?? null }));
}

/** Eğitmenin görev aldığı etkinliklerdeki destek talepleri. */
export async function myTicketQueue(p: Principal | null) {
  requireAuth(p);
  const ids = [...new Set(p.roles.filter((r) => r.eventId && (r.role === "INSTRUCTOR" || r.role === "ASSISTANT_INSTRUCTOR")).map((r) => r.eventId as string))];
  const lists = await Promise.all(ids.map((id) => eventTickets(p, id)));
  return lists.flat();
}
