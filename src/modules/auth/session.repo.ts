import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/crypto";
import type { Prisma } from "@/generated/prisma/client";
import { AUTH } from "./auth.config";

export async function createSession(userId: string, meta: { ip?: string | null; userAgent?: string | null }, tx: Prisma.TransactionClient = db) {
  const token = randomToken();
  await tx.session.create({
    data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + AUTH.sessionTtlMs), ip: meta.ip, userAgent: meta.userAgent?.slice(0, 300) },
  });
  return token;
}

/** Geçerli oturumun kullanıcısını döner; süresi dolmuş, iptal edilmiş, boşta kalmış veya pasif kullanıcıyı reddeder. */
export async function validateSession(token: string) {
  const s = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    select: { id: true, expiresAt: true, revokedAt: true, lastSeenAt: true, user: { select: { id: true, isActive: true, mustChangePassword: true, fullName: true, email: true } } },
  });
  const now = Date.now();
  if (!s || s.revokedAt || s.expiresAt.getTime() < now || now - s.lastSeenAt.getTime() > AUTH.sessionIdleMs || !s.user.isActive) return null;
  if (now - s.lastSeenAt.getTime() > 5 * 60_000) await db.session.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  return { sessionId: s.id, user: s.user };
}

export const revokeSession = (token: string) =>
  db.session.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: new Date() } });

export const activeSessionCount = (userId: string) =>
  db.session.count({ where: { userId, revokedAt: null, expiresAt: { gt: new Date() }, lastSeenAt: { gt: new Date(Date.now() - AUTH.sessionIdleMs) } } });

/** Bu cihaz dışındaki tüm oturumları kapatır. */
export const revokeOtherSessions = (userId: string, keepSessionId: string) =>
  db.session.updateMany({ where: { userId, revokedAt: null, id: { not: keepSessionId } }, data: { revokedAt: new Date() } });

export const revokeAllSessions = (userId: string, tx: Prisma.TransactionClient = db) =>
  tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
