import type { Prisma, Role } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAuth, type Principal } from "@/lib/authz";

type Tx = Prisma.TransactionClient;
export interface NotificationInput { type: string; title: string; body: string; link?: string }

export async function notifyUsers(tx: Tx, userIds: string[], n: NotificationInput) {
  const ids = [...new Set(userIds)];
  if (ids.length) await tx.notification.createMany({ data: ids.map((userId) => ({ userId, ...n })) });
}

export async function notifyEventRole(tx: Tx, eventId: string, roles: Role[], n: NotificationInput) {
  const rows = await tx.roleAssignment.findMany({ where: { eventId, role: { in: roles } }, select: { userId: true } });
  await notifyUsers(tx, rows.map((r) => r.userId), n);
}

export async function myNotifications(p: Principal | null, unreadOnly = false) {
  requireAuth(p);
  return db.notification.findMany({ where: { userId: p.id, ...(unreadOnly && { readAt: null }) }, orderBy: { createdAt: "desc" }, take: 50 });
}

export async function unreadCount(p: Principal | null) {
  return p ? db.notification.count({ where: { userId: p.id, readAt: null } }) : 0;
}

/** Yalnızca kendi bildirimini okundu işaretler (where içinde userId: IDOR yok). */
export async function markRead(p: Principal | null, ids: string[]) {
  requireAuth(p);
  await db.notification.updateMany({ where: { id: { in: ids }, userId: p.id, readAt: null }, data: { readAt: new Date() } });
}
