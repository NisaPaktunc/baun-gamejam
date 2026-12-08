import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";
import { revokeAllSessions } from "@/modules/auth/session.repo";
import { profileSchema, roleChangeSchema, setActiveSchema } from "./users.schema";

/** Etkinlik organizatörünün kendi etkinliğinde atayabileceği roller. Global roller yalnızca sistem yöneticisi. */
const EVENT_ASSIGNABLE = new Set(["ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY", "PARTICIPANT"]);

function assertCanChangeRole(p: Principal, role: string, eventId: string | null) {
  if (can(p, "user.manage")) return;
  if (eventId && EVENT_ASSIGNABLE.has(role) && can(p, "event.manage", eventId)) return;
  throw new AppError("FORBIDDEN", "Bu rolü atama yetkiniz yok.");
}

export async function assignRole(p: Principal | null, input: unknown) {
  requireAuth(p);
  const { userId, role, eventId } = roleChangeSchema.parse(input);
  assertCanChangeRole(p, role, eventId);
  if (role === "SYSTEM_ADMIN" && eventId) throw new AppError("VALIDATION", "Sistem yöneticisi rolü etkinliğe bağlanamaz.");
  return db.$transaction(async (tx) => {
    const existing = await tx.roleAssignment.findFirst({ where: { userId, role, eventId } });
    const r = existing ?? (await tx.roleAssignment.create({ data: { userId, role, eventId } }));
    await audit({ actorId: p.id, eventId, action: "role.assign", entity: "User", entityId: userId, meta: { role } }, tx);
    return r;
  });
}

/** Rol kaldırılınca kullanıcının oturumları iptal edilir: yetkiler anında güncellenir (kabul testi 12). */
export async function revokeRole(p: Principal | null, input: unknown) {
  requireAuth(p);
  const { userId, role, eventId } = roleChangeSchema.parse(input);
  assertCanChangeRole(p, role, eventId);
  if (userId === p.id && role === "SYSTEM_ADMIN") throw new AppError("VALIDATION", "Kendi yönetici rolünüzü kaldıramazsınız.");
  await db.$transaction(async (tx) => {
    await tx.roleAssignment.deleteMany({ where: { userId, role, eventId } });
    await audit({ actorId: p.id, eventId, action: "role.revoke", entity: "User", entityId: userId, meta: { role } }, tx);
  });
}

export async function setUserActive(p: Principal | null, input: unknown) {
  authorize(p, "user.manage");
  const { userId, active } = setActiveSchema.parse(input);
  if (userId === p.id) throw new AppError("VALIDATION", "Kendi hesabınızı pasifleştiremezsiniz.");
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { isActive: active } });
    if (!active) await revokeAllSessions(userId, tx);
    await audit({ actorId: p.id, action: active ? "user.activate" : "user.deactivate", entity: "User", entityId: userId }, tx);
  });
}

/** Kullanıcı yalnızca kendi profilini düzenler (IDOR yok: hedef id istemciden alınmaz). */
export async function updateOwnProfile(p: Principal | null, input: unknown) {
  requireAuth(p);
  const data = profileSchema.parse(input);
  return db.user.update({
    where: { id: p.id },
    data: { fullName: data.fullName, phone: data.phone || null, bio: data.bio },
    select: { id: true, fullName: true, phone: true, bio: true },
  });
}
