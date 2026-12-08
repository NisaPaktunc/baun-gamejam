import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, hasRole, requireAuth, type Principal } from "@/lib/authz";

export async function loadSession(sessionId: string) {
  const s = await db.trainingSession.findUnique({ where: { id: sessionId }, include: { staff: true } });
  if (!s) throw new AppError("NOT_FOUND", "Eğitim bulunamadı.");
  return s;
}

export const isStaff = (s: { staff: { userId: string }[] }, userId: string) => s.staff.some((x) => x.userId === userId);

/** Eğitim içeriğini görebilenler: organizatör, o eğitimin eğitmenleri, etkinliğin katılımcıları. */
export function assertCanViewSession(p: Principal | null, s: { eventId: string; staff: { userId: string }[] }) {
  requireAuth(p);
  if (can(p, "training.manage", s.eventId) || isStaff(s, p.id) || hasRole(p, "PARTICIPANT", s.eventId)) return;
  throw new AppError("FORBIDDEN", "Bu eğitime erişiminiz yok.");
}

/** Eğitimi yönetebilenler: organizatör veya o eğitimin eğitmen/yardımcısı. */
export function assertCanRunSession(p: Principal | null, s: { eventId: string; staff: { userId: string }[] }) {
  requireAuth(p);
  if (can(p, "training.manage", s.eventId) || isStaff(s, p.id)) return;
  throw new AppError("FORBIDDEN", "Bu eğitim için yetkiniz yok.");
}
