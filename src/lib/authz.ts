import type { Role } from "@/generated/prisma/client";
import { db } from "./db";
import { AppError } from "./errors";

/** Sunucu tarafı yetki: rol + etkinlik kapsamı. Kaynak sahipliği servislerde ayrıca kontrol edilir. */
export type Permission =
  | "system.manage"
  | "user.manage"
  | "event.create"
  | "event.manage"
  | "event.view_private"
  | "application.review"
  | "training.manage"
  | "training.teach"
  | "payout.manage"
  | "attendance.manage"
  | "team.manage"
  | "jam.participate"
  | "game.submit"
  | "jury.evaluate"
  | "media.moderate"
  | "budget.manage"
  | "report.view";

/** Yetki matrisi (docs/authorization-matrix.md bu tablodan üretilir). */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  SYSTEM_ADMIN: [
    "system.manage", "user.manage", "event.create", "event.manage", "event.view_private",
    "application.review", "training.manage", "payout.manage", "attendance.manage", "team.manage",
    "media.moderate", "budget.manage", "report.view",
  ],
  ORGANIZER: [
    "event.manage", "event.view_private", "application.review", "training.manage", "payout.manage",
    "attendance.manage", "team.manage", "media.moderate", "budget.manage", "report.view",
  ],
  INSTRUCTOR: ["training.teach", "attendance.manage"],
  ASSISTANT_INSTRUCTOR: ["training.teach"],
  JURY: ["jury.evaluate"],
  PARTICIPANT: ["jam.participate", "game.submit"],
  APPLICANT: [],
};

export interface Principal {
  id: string;
  roles: { role: Role; eventId: string | null }[];
}

export async function loadPrincipal(userId: string): Promise<Principal | null> {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, isActive: true, roles: { select: { role: true, eventId: true } } },
  });
  return u?.isActive ? { id: u.id, roles: u.roles } : null;
}

/** Global rol (eventId null) tüm etkinliklerde geçerli; etkinlik rolü yalnızca o etkinlikte. */
export function can(p: Principal | null, perm: Permission, eventId?: string | null): boolean {
  if (!p) return false;
  return p.roles.some(
    (r) => (r.eventId === null || (eventId != null && r.eventId === eventId)) && ROLE_PERMISSIONS[r.role].includes(perm),
  );
}

export function hasRole(p: Principal | null, role: Role, eventId?: string | null): boolean {
  return !!p?.roles.some((r) => r.role === role && (r.eventId === null || r.eventId === eventId));
}

export function requireAuth(p: Principal | null): asserts p is Principal {
  if (!p) throw new AppError("UNAUTHORIZED", "Giriş yapmanız gerekiyor.");
}

export function authorize(p: Principal | null, perm: Permission, eventId?: string | null): asserts p is Principal {
  requireAuth(p);
  if (!can(p, perm, eventId)) throw new AppError("FORBIDDEN", "Bu işlem için yetkiniz yok.");
}
