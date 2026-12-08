import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { can, loadPrincipal } from "@/lib/authz";
import { assignRole, revokeRole, setUserActive } from "@/modules/users/users.service";
import { defaultEventSettings } from "@/modules/event/settings.schema";
import { cleanupUsers, makeUser, uid } from "./helpers";

let admin: string, org: string, other: string, eventA: string, eventB: string;

beforeAll(async () => {
  [admin, org, other] = (await Promise.all([makeUser(), makeUser(), makeUser()])).map((u) => u.id);
  const mk = () => db.event.create({ data: { slug: uid(), name: "E", year: 2026, description: "-", settings: defaultEventSettings } });
  [eventA, eventB] = (await Promise.all([mk(), mk()])).map((e) => e.id);
  await db.roleAssignment.createMany({ data: [{ userId: admin, role: "SYSTEM_ADMIN" }, { userId: org, role: "ORGANIZER", eventId: eventA }] });
});
afterAll(async () => {
  await db.event.deleteMany({ where: { id: { in: [eventA, eventB] } } });
  await cleanupUsers([admin, org, other]);
});

describe("etkinlik bazlı yetki (kabul testi 07)", () => {
  it("organizatör yalnızca kendi etkinliğini yönetebilir", async () => {
    const p = await loadPrincipal(org);
    expect(can(p, "event.manage", eventA)).toBe(true);
    expect(can(p, "event.manage", eventB)).toBe(false);
    expect(can(p, "user.manage")).toBe(false);
  });
  it("organizatör başka etkinliğe rol atayamaz", async () => {
    const p = await loadPrincipal(org);
    await expect(assignRole(p, { userId: other, role: "JURY", eventId: eventB })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("organizatör global rol atayamaz", async () => {
    const p = await loadPrincipal(org);
    await expect(assignRole(p, { userId: other, role: "SYSTEM_ADMIN", eventId: null })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("organizatör kendi etkinliğine jüri atar; kaldırınca yetki anında düşer (kabul testi 12)", async () => {
    const p = await loadPrincipal(org);
    await assignRole(p, { userId: other, role: "JURY", eventId: eventA });
    await assignRole(p, { userId: other, role: "JURY", eventId: eventA }); // idempotent
    expect(can(await loadPrincipal(other), "jury.evaluate", eventA)).toBe(true);
    await revokeRole(p, { userId: other, role: "JURY", eventId: eventA });
    expect(can(await loadPrincipal(other), "jury.evaluate", eventA)).toBe(false);
  });
  it("yalnızca yönetici hesap pasifleştirebilir ve denetim kaydı düşer", async () => {
    await expect(setUserActive(await loadPrincipal(org), { userId: other, active: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await setUserActive(await loadPrincipal(admin), { userId: other, active: false });
    expect(await loadPrincipal(other)).toBeNull();
    expect(await db.auditLog.count({ where: { entityId: other, action: "user.deactivate" } })).toBe(1);
  });
});
