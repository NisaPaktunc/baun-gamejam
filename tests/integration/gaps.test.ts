import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { loadPrincipal, type Principal } from "@/lib/authz";
import { sendReminders } from "@/modules/announce/reminders.service";
import { runDueJobs } from "@/modules/maintenance/jobs.service";
import { dashboardCsv, eventDashboard } from "@/modules/report/report.service";
import { eventReportPdf } from "@/modules/report/report-pdf";
import { exportApplicationsCsv } from "@/modules/application/application.service";
import { systemAuditLog } from "@/modules/report/audit-log.service";
import { assignWorkspace, updateTeamProfile } from "@/modules/team/team.service";
import { workspace } from "@/modules/jam/jam.service";
import { defaultEventSettings, eventSettingsSchema } from "@/modules/event/settings.schema";
import { cleanupUsers, makeUser, uid } from "./helpers";

const H = 3600_000;
const users: string[] = [], faculties: string[] = [];
let eventId: string, org: Principal, stu: Principal, waiting: string, applied: string, outsider: string, sessionId: string, teamA: string, teamB: string;
const P = async (id: string) => (await loadPrincipal(id))!;
const user = async () => { const u = await makeUser(); users.push(u.id); return u; };
const count = (userId: string, type: string) => db.notification.count({ where: { userId, type } });

beforeAll(async () => {
  const [o, s, w, a, x] = [await user(), await user(), await user(), await user(), await user()];
  [waiting, applied, outsider] = [w.id, a.id, x.id];
  // "reminders" alanı bilerek yok: önceden kaydedilmiş etkinlik ayarları da çalışmalı.
  const { reminders: _r, ...settings } = defaultEventSettings; // eslint-disable-line @typescript-eslint/no-unused-vars
  const now = Date.now();
  eventId = (await db.event.create({ data: { slug: uid(), name: "Eksikler", year: 2027, description: "-", status: "PUBLISHED", settings, phases: { create: { type: "APPLICATION", startsAt: new Date(now - H), endsAt: new Date(now + 20 * H) } } } })).id;
  await db.roleAssignment.createMany({ data: [{ userId: o.id, role: "ORGANIZER", eventId }, { userId: s.id, role: "PARTICIPANT", eventId }, { userId: w.id, role: "APPLICANT" }, { userId: a.id, role: "APPLICANT" }] });
  const file = await db.fileObject.create({ data: { ownerId: o.id, visibility: "PRIVATE", storageKey: `t/${uid()}`, originalName: "t.pdf", mime: "application/pdf", size: 1, sha256: "x" } });
  const app = async (u: { id: string; email: string }, category: "PROGRAMMER" | "DESIGNER", grade: number, status: "SUBMITTED" | "ACCEPTED") => {
    const f = await db.faculty.create({ data: { name: `F ${uid()}`, departments: { create: { name: "B" } } }, include: { departments: true } });
    faculties.push(f.id);
    await db.application.create({ data: { eventId, userId: u.id, studentNo: uid(), fullName: `Aday ${category}`, phone: "05550000000", email: u.email, departmentId: f.departments[0].id, grade, gpa: "3.00", category, transcriptFileId: file.id, status } });
  };
  await app(a, "DESIGNER", 2, "SUBMITTED");
  await app(s, "PROGRAMMER", 3, "ACCEPTED");
  sessionId = (await db.trainingSession.create({ data: { eventId, title: "Unity temelleri", description: "-", location: "Lab 1", startsAt: new Date(now + 10 * H), plannedMinutes: 60 } })).id;
  teamA = (await db.team.create({ data: { eventId, name: "A", members: { create: { eventId, userId: s.id, category: "PROGRAMMER" } } } })).id;
  teamB = (await db.team.create({ data: { eventId, name: "B" } })).id;
  [org, stu] = [await P(o.id), await P(s.id)];
});
afterAll(async () => {
  await db.application.deleteMany({ where: { eventId } });
  await db.emailOutbox.deleteMany({ where: { eventId } });
  await db.event.delete({ where: { id: eventId } });
  await db.department.deleteMany({ where: { facultyId: { in: faculties } } });
  await db.faculty.deleteMany({ where: { id: { in: faculties } } });
  await db.fileObject.deleteMany({ where: { ownerId: { in: users } } });
  await cleanupUsers(users);
});

describe("hatırlatmalar", () => {
  it("başvuru son tarihi ve eğitim yalnızca ilgililere, eş zamanlı çalışmada bile bir kez gider", async () => {
    await Promise.all([sendReminders(), sendReminders()]);
    await sendReminders();
    const apply = `reminder.application:${eventId}`, training = `reminder.training:${sessionId}`;
    expect(await count(waiting, apply)).toBe(1);
    expect(await count(applied, apply)).toBe(1);
    expect(await count(outsider, apply)).toBe(0);
    expect(await count(stu.id, training)).toBe(1);
    expect(await count(waiting, training)).toBe(0);
    const emails = (await db.user.findMany({ where: { id: { in: users } }, select: { email: true } })).map((u) => u.email);
    expect(await db.emailOutbox.count({ where: { eventId, templateKey: "reminder", toEmail: { in: emails } } })).toBe(3);
  });
  it("süre dışındaysa veya ayar 0 ise gitmez", async () => {
    await db.notification.deleteMany({ where: { userId: { in: users } } });
    await sendReminders(new Date(Date.now() - 30 * H));
    await db.event.update({ where: { id: eventId }, data: { settings: { ...defaultEventSettings, reminders: { ...defaultEventSettings.reminders, applicationHours: 0, trainingHours: 0 } } } });
    await sendReminders();
    expect(await db.notification.count({ where: { userId: { in: users } } })).toBe(0);
  });
  it("eski etkinlik ayarına varsayılan süreler eklenir", () => {
    const { reminders: _r, ...old } = defaultEventSettings; // eslint-disable-line @typescript-eslint/no-unused-vars
    expect(eventSettingsSchema.parse(old).reminders).toEqual(defaultEventSettings.reminders);
  });
});

describe("ziyaretle tetiklenen zamanlanmış işler", () => {
  it("on dakikada bir çalışır ve süresi gelen duyuruyu dağıtır", async () => {
    await db.rateLimitBucket.deleteMany({ where: { key: "jobs:tick" } });
    const a = await db.announcement.create({ data: { eventId, title: "Planlı", body: "x", audience: ["PARTICIPANT"], publishAt: new Date(Date.now() - 1000), createdById: org.id } });
    const t = Date.now();
    expect(await runDueJobs(t)).toBe(true);
    expect((await db.announcement.findUniqueOrThrow({ where: { id: a.id } })).deliveredAt).not.toBeNull();
    expect(await runDueJobs(t + 1000)).toBe(false);
    expect(await runDueJobs(t + 120_000)).toBe(false);
    await db.rateLimitBucket.update({ where: { key: "jobs:tick" }, data: { resetAt: new Date(Date.now() - 1000) } });
    expect(await runDueJobs(t + 240_000)).toBe(true);
  });
});

describe("rapor filtresi", () => {
  it("ekran, CSV ve başvuru listesi aynı filtreyi kullanır; geçersiz değer yok sayılır", async () => {
    const d = await eventDashboard(org, eventId, { category: "DESIGNER" });
    expect(d.applications).toMatchObject({ all: 2, total: 1, byCategory: { DESIGNER: 1 }, byGrade: { "2": 1 } });
    expect((await eventDashboard(org, eventId, { facultyId: faculties[1] })).applications.byGrade).toEqual({ "3": 1 });
    expect((await eventDashboard(org, eventId, { grade: "99", category: "x" })).applications.total).toBe(2);
    expect(await dashboardCsv(org, eventId, { grade: "2" })).toContain("2. sınıf");
    const csv = await exportApplicationsCsv(org, eventId, { category: "DESIGNER" });
    expect(csv).toContain("Aday DESIGNER");
    expect(csv).not.toContain("Aday PROGRAMMER");
    expect((await eventReportPdf(org, eventId, { category: "DESIGNER" })).subarray(0, 4).toString()).toBe("%PDF");
    await expect(eventDashboard(stu, eventId, {})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("takım çalışma alanı", () => {
  it("organizatör ayırır, takım alanını ve ekipmanını görür; aynı alan ikinci takıma verilemez", async () => {
    await expect(assignWorkspace(stu, { eventId, teamId: teamA, workspace: "Lab 2" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await assignWorkspace(org, { eventId, teamId: teamA, workspace: "Lab 2" });
    await expect(assignWorkspace(org, { eventId, teamId: teamB, workspace: "Lab 2" })).rejects.toMatchObject({ code: "CONFLICT" });
    await db.inventoryItem.createMany({ data: [{ eventId, name: "Tablet", quantity: 1, assignedTeamId: teamA }, { eventId, name: "Kulaklık", quantity: 3, assignedTeamId: teamB }] });
    const w = await workspace(stu, teamA);
    expect(w).toMatchObject({ workspace: "Lab 2", equipment: [{ name: "Tablet" }] });
    expect(await count(stu.id, "team.workspace")).toBe(1);
    await updateTeamProfile(stu, { teamId: teamA, name: "A2", workspace: "Lab 9" });
    expect((await workspace(stu, teamA))?.workspace).toBe("Lab 2");
  });
});

describe("sistem geneli işlem kaydı", () => {
  it("yalnızca yönetici görür; etkinlik dışı kayıtları içerir ve türe göre süzer", async () => {
    await audit({ actorId: stu.id, action: "auth.login", entity: "User", entityId: stu.id });
    await expect(systemAuditLog(org, {})).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(systemAuditLog(null, {})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    const a = await user();
    await db.roleAssignment.create({ data: { userId: a.id, role: "SYSTEM_ADMIN" } });
    const admin = await P(a.id);
    const login = await systemAuditLog(admin, { group: "hesap", event: "genel", page: "abc" });
    expect(login.rows.some((r) => r.actorId === stu.id && r.action === "auth.login")).toBe(true);
    expect(login.rows.every((r) => /^(auth|user)\./.test(r.action) && r.event === "—")).toBe(true);
    const byEvent = await systemAuditLog(admin, { event: eventId });
    expect(byEvent.rows.some((r) => r.action === "team.workspace" && r.event === "Eksikler")).toBe(true);
    expect((await systemAuditLog(admin, { to: "2000-01-01" })).total).toBe(0);
  });
});
