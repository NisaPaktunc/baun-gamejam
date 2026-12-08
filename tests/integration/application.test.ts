import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loadPrincipal, type Principal } from "@/lib/authz";
import * as appSvc from "@/modules/application/application.service";
import { uploadFile, readFileFor } from "@/modules/files/files.service";
import { processOutbox } from "@/modules/notify/outbox-worker";
import { defaultEventSettings } from "@/modules/event/settings.schema";
import { cleanupUsers, makeUser, uid } from "./helpers";

const users: string[] = [];
const events: string[] = [];
let org: Principal, departmentId: string, eventId: string;
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF");

async function newEvent(quota = { programmer: 2, designer: 1 }) {
  const now = Date.now();
  const e = await db.event.create({
    data: {
      slug: uid(), name: "Kamp", year: 2026, description: "-", status: "PUBLISHED",
      settings: { ...defaultEventSettings, quotas: quota, teams: { count: 1, programmersPerTeam: 1, designersPerTeam: 1 } },
      phases: { create: { type: "APPLICATION", startsAt: new Date(now - 86400_000), endsAt: new Date(now + 86400_000) } },
      criteria: { create: [{ name: "Motivasyon", weight: 1, maxScore: 10 }] },
    },
  });
  events.push(e.id);
  return e.id;
}

async function applicant(eid: string, category: "PROGRAMMER" | "DESIGNER" = "PROGRAMMER", studentNo = String(Math.floor(1e10 + Math.random() * 9e10))) {
  const u = await makeUser();
  users.push(u.id);
  const p = (await loadPrincipal(u.id))!;
  const f = await uploadFile(p, "transcript", { name: "transkript.pdf", data: PDF });
  const a = await appSvc.submitApplication(p, {
    eventId: eid, studentNo, fullName: "Sentetik Öğrenci", phone: "05551234567", departmentId,
    grade: 2, gpa: 3.2, category, transcriptFileId: f.id,
  });
  return { p, app: a, fileId: f.id, studentNo };
}

beforeAll(async () => {
  const fac = await db.faculty.create({ data: { name: `Müh ${uid()}`, departments: { create: { name: "Bilgisayar" } } }, include: { departments: true } });
  departmentId = fac.departments[0].id;
  eventId = await newEvent();
  const o = await makeUser();
  users.push(o.id);
  await db.roleAssignment.create({ data: { userId: o.id, role: "ORGANIZER", eventId } });
  org = (await loadPrincipal(o.id))!;
});
afterAll(async () => {
  await db.application.deleteMany({ where: { eventId: { in: events } } });
  await db.event.deleteMany({ where: { id: { in: events } } });
  await db.fileObject.deleteMany({ where: { ownerId: { in: users } } });
  await cleanupUsers(users);
  await db.emailOutbox.deleteMany({});
});

describe("başvuru", () => {
  it("mükerrer başvuru engellenir (kabul testi 01)", async () => {
    const { p, fileId, studentNo } = await applicant(eventId);
    await expect(appSvc.submitApplication(p, {
      eventId, studentNo, fullName: "Sentetik Öğrenci", phone: "05551234567", departmentId, grade: 2, gpa: 3.2, category: "PROGRAMMER", transcriptFileId: fileId,
    })).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("başvuru süresi bitince veya karar verilince başvuru düzenlenemez", async () => {
    const eid = await newEvent();
    const a = await applicant(eid);
    const body = { eventId: eid, studentNo: a.studentNo, fullName: "Yeni Ad", phone: "05551234567", departmentId, grade: 3, gpa: 3.5, category: "PROGRAMMER", transcriptFileId: a.fileId };
    await appSvc.updateMyApplication(a.p, a.app.id, body); // süre içinde: başarılı
    await db.eventPhase.updateMany({ where: { eventId: eid, type: "APPLICATION" }, data: { endsAt: new Date(Date.now() - 1000) } });
    await expect(appSvc.updateMyApplication(a.p, a.app.id, body)).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("üniversite dışı e-posta başvuramaz", async () => {
    const u = await db.user.create({ data: { email: `${uid()}@gmail.com`, fullName: "X", emailVerifiedAt: new Date() } });
    users.push(u.id);
    const p = (await loadPrincipal(u.id))!;
    const f = await uploadFile(p, "transcript", { name: "t.pdf", data: PDF });
    await expect(appSvc.submitApplication(p, { eventId, studentNo: "202612345", fullName: "Sentetik", phone: "05551234567", departmentId, grade: 2, gpa: 3, category: "DESIGNER", transcriptFileId: f.id }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("başkasının transkriptini kullanamaz ve okuyamaz (kabul testi 06)", async () => {
    const a = await applicant(eventId, "DESIGNER");
    const b = await makeUser();
    users.push(b.id);
    const pb = (await loadPrincipal(b.id))!;
    await expect(readFileFor(pb, a.fileId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(readFileFor(org, a.fileId)).resolves.toBeTruthy();
    await expect(readFileFor(null, a.fileId)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
  it("PDF olmayan veya 10 MB üstü dosya reddedilir (kabul testi 19)", async () => {
    await expect(uploadFile(org, "transcript", { name: "x.pdf", data: Buffer.from("MZ not a pdf") })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(uploadFile(org, "transcript", { name: "x.pdf", data: Buffer.concat([PDF, Buffer.alloc(11 * 1024 * 1024)]) })).rejects.toMatchObject({ code: "VALIDATION" });
  });
});

describe("seçim ve kabul", () => {
  it("son kontenjan için eş zamanlı iki kabul kotayı aşmaz (kabul testi 02)", async () => {
    const eid = await newEvent({ programmer: 1, designer: 1 });
    await db.roleAssignment.create({ data: { userId: org.id, role: "ORGANIZER", eventId: eid } });
    const o2 = (await loadPrincipal(org.id))!;
    const [a, b] = await Promise.all([applicant(eid), applicant(eid)]);
    const r = await Promise.allSettled([
      appSvc.decide(o2, { applicationId: a.app.id, decision: "ACCEPTED", reason: "Manuel seçim testi" }),
      appSvc.decide(o2, { applicationId: b.app.id, decision: "ACCEPTED", reason: "Manuel seçim testi" }),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await db.application.count({ where: { eventId: eid, status: "ACCEPTED" } })).toBe(1);
  });
  it("önceki yıl reddedilen aday tanınır ve öncelik puanı alır (kabul testi 03)", async () => {
    const old = await newEvent();
    const a = await applicant(old);
    await db.application.update({ where: { id: a.app.id }, data: { status: "REJECTED" } });
    const eid = await newEvent();
    await db.roleAssignment.create({ data: { userId: org.id, role: "ORGANIZER", eventId: eid } });
    const o2 = (await loadPrincipal(org.id))!;
    const fresh = await db.fileObject.create({ data: { ownerId: a.p.id, visibility: "PRIVATE", storageKey: `test/${uid()}`, originalName: "t.pdf", mime: "application/pdf", size: 10, sha256: "x" } });
    await appSvc.submitApplication(a.p, { eventId: eid, studentNo: a.studentNo, fullName: "Sentetik Öğrenci", phone: "05551234567", departmentId, grade: 1, gpa: 3, category: "PROGRAMMER", transcriptFileId: fresh.id });
    const list = await appSvc.listApplications(o2, { eventId: eid });
    expect(list.items[0].previouslyRejected).toBe(true);
    const rank = await appSvc.computeRanking(o2, eid);
    expect(rank.PROGRAMMER[0].finalScore).toBe(defaultEventSettings.selection.previouslyRejectedBonus);
  });
  it("e-posta hatasında kabul kaydı korunur ve yeniden denenir (kabul testi 04)", async () => {
    const eid = await newEvent();
    await db.roleAssignment.create({ data: { userId: org.id, role: "ORGANIZER", eventId: eid } });
    const o2 = (await loadPrincipal(org.id))!;
    const a = await applicant(eid);
    await db.emailOutbox.updateMany({ data: { status: "SENT" } });
    await appSvc.decide(o2, { applicationId: a.app.id, decision: "ACCEPTED", reason: "Test kabulü" });
    const failing = { send: async () => { throw new Error("SMTP down"); } };
    const r1 = await processOutbox(failing);
    expect(r1.failed).toBeGreaterThan(0);
    expect((await db.application.findUniqueOrThrow({ where: { id: a.app.id } })).status).toBe("ACCEPTED");
    const job = await db.emailOutbox.findFirstOrThrow({ where: { templateKey: "application.accepted", toEmail: (await db.user.findUniqueOrThrow({ where: { id: a.p.id } })).email } });
    expect(job).toMatchObject({ status: "PENDING", attempts: 1 });
    await db.emailOutbox.update({ where: { id: job.id }, data: { sendAfter: new Date() } });
    const sent: string[] = [];
    await processOutbox({ send: async (m) => void sent.push(m.subject) });
    expect((await db.emailOutbox.findUniqueOrThrow({ where: { id: job.id } })).status).toBe("SENT");
  });
  it("süresi dolan davet yedekteki sıradakine geçer; katılım onayı rol verir", async () => {
    const eid = await newEvent({ programmer: 1, designer: 1 });
    await db.roleAssignment.create({ data: { userId: org.id, role: "ORGANIZER", eventId: eid } });
    const o2 = (await loadPrincipal(org.id))!;
    const a = await applicant(eid), b = await applicant(eid);
    await appSvc.scoreApplication(o2, { applicationId: a.app.id, scores: [{ criterionId: (await db.selectionCriterion.findFirstOrThrow({ where: { eventId: eid } })).id, score: 9 }] });
    const res = await appSvc.finalizeSelection(o2, eid);
    expect(res).toEqual({ accepted: 1, waitlisted: 1 });
    await db.invitation.update({ where: { applicationId: a.app.id }, data: { deadline: new Date(Date.now() - 1000) } });
    await expect(appSvc.respondInvitation(a.p, a.app.id, true)).rejects.toMatchObject({ code: "CONFLICT" });
    await appSvc.expireInvitations();
    expect((await db.application.findUniqueOrThrow({ where: { id: b.app.id } })).status).toBe("ACCEPTED");
    await appSvc.respondInvitation(b.p, b.app.id, true);
    expect(await db.roleAssignment.count({ where: { userId: b.p.id, role: "PARTICIPANT", eventId: eid } })).toBe(1);
  });
  it("puan, kriter üst sınırını aşamaz; yetkisiz kişi puanlayamaz", async () => {
    const a = await applicant(eventId, "DESIGNER");
    const c = await db.selectionCriterion.findFirstOrThrow({ where: { eventId } });
    await expect(appSvc.scoreApplication(org, { applicationId: a.app.id, scores: [{ criterionId: c.id, score: 11 }] })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(appSvc.scoreApplication(a.p, { applicationId: a.app.id, scores: [{ criterionId: c.id, score: 5 }] })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("CSV formül enjeksiyonuna karşı kaçışlanır", async () => {
    const a = await applicant(eventId, "DESIGNER");
    await db.application.update({ where: { id: a.app.id }, data: { fullName: "=HYPERLINK(\"x\")" } });
    const csv = await appSvc.exportApplicationsCsv(org, eventId);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
