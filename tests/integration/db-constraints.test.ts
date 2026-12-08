import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { defaultEventSettings } from "@/modules/event/settings.schema";

// Kabul testi 01 ve veri bütünlüğü: mükerrerlik DB seviyesinde engellenir.
const tag = `t${Date.now()}`;
let eventId = "", userId = "", departmentId = "", fileId = "";

beforeAll(async () => {
  const fac = await db.faculty.create({ data: { name: `Fak ${tag}`, departments: { create: { name: "Bilgisayar" } } }, include: { departments: true } });
  departmentId = fac.departments[0].id;
  const user = await db.user.create({ data: { email: `${tag}@ogr.balikesir.edu.tr`, fullName: "Test Öğrenci" } });
  userId = user.id;
  fileId = (await db.fileObject.create({ data: { ownerId: userId, visibility: "PRIVATE", storageKey: `${tag}/t.pdf`, originalName: "t.pdf", mime: "application/pdf", size: 10, sha256: "x" } })).id;
  eventId = (await db.event.create({ data: { slug: tag, name: "Test", year: 2026, description: "-", settings: defaultEventSettings } })).id;
});

afterAll(async () => {
  await db.application.deleteMany({ where: { eventId } });
  await db.roleAssignment.deleteMany({ where: { userId } });
  await db.event.delete({ where: { id: eventId } });
  await db.fileObject.deleteMany({ where: { ownerId: userId } });
  await db.user.delete({ where: { id: userId } });
  await db.department.deleteMany({ where: { id: departmentId } });
  await db.faculty.deleteMany({ where: { name: `Fak ${tag}` } });
  await db.$disconnect();
});

const app = () => ({
  eventId, userId, departmentId, transcriptFileId: fileId,
  studentNo: tag, fullName: "Test Öğrenci", phone: "5550000000", email: `${tag}@ogr.balikesir.edu.tr`,
  grade: 2, gpa: "3.10", category: "PROGRAMMER" as const,
});

describe("DB kısıtları", () => {
  it("aynı etkinliğe mükerrer başvuru reddedilir", async () => {
    await db.application.create({ data: app() });
    await expect(db.application.create({ data: app() })).rejects.toThrow();
  });
  it("global rol (eventId null) iki kez atanamaz", async () => {
    await db.roleAssignment.create({ data: { userId, role: "SYSTEM_ADMIN" } });
    await expect(db.roleAssignment.create({ data: { userId, role: "SYSTEM_ADMIN" } })).rejects.toThrow();
  });
  it("geçersiz GNO CHECK kısıtına takılır", async () => {
    await expect(db.application.create({ data: { ...app(), studentNo: `${tag}b`, gpa: "5.00" } })).rejects.toThrow();
  });
});
