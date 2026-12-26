import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loadPrincipal, type Principal } from "@/lib/authz";
import * as appSvc from "@/modules/application/application.service";
import * as authSvc from "@/modules/auth/auth.service";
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
  it("aynı kişinin eş zamanlı 5 başvurusundan yalnızca biri kaydedilir", async () => {
    const u = await makeUser();
    users.push(u.id);
    const p = (await loadPrincipal(u.id))!;
    const f = await uploadFile(p, "transcript", { name: "transkript.pdf", data: PDF });
    const body = { eventId, studentNo: String(Math.floor(1e10 + Math.random() * 9e10)), fullName: "Sentetik Öğrenci", phone: "05551234567", departmentId, grade: 2, gpa: 3.2, category: "PROGRAMMER", transcriptFileId: f.id };
    const r = await Promise.allSettled(Array.from({ length: 5 }, () => appSvc.submitApplication(p, body)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    for (const x of r) if (x.status === "rejected") expect(x.reason).toMatchObject({ code: "CONFLICT" });
    expect(await db.application.count({ where: { eventId, userId: u.id } })).toBe(1);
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

describe("takım uyumu alanları", () => {
  it("karakterler yalnızca açık rızayla saklanır; aynı karakter iki kez seçilemez", async () => {
    const eid = await newEvent();
    const base = { eventId: eid, fullName: "Sentetik Ziyaretçi", phone: "05551234567", departmentId, grade: "2", gpa: "3.10", category: "PROGRAMMER", skillLevel: "ADVANCED" };
    const pdf = () => ({ name: "t.pdf", data: PDF });
    const sno = () => String(Math.floor(1e10 + Math.random() * 9e10));
    const mail = () => `${uid()}@ogr.balikesir.edu.tr`;
    await expect(appSvc.submitGuestApplication({ ...base, studentNo: sno(), email: mail(), primaryArchetype: "rune" }, pdf(), { ip: uid() })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(appSvc.submitGuestApplication({ ...base, studentNo: sno(), email: mail(), primaryArchetype: "rune", secondaryArchetype: "rune", teamFitConsent: true }, pdf(), { ip: uid() })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(appSvc.submitGuestApplication({ ...base, studentNo: sno(), email: mail(), primaryArchetype: "kotu" , teamFitConsent: true }, pdf(), { ip: uid() })).rejects.toBeTruthy();
    const r = await appSvc.submitGuestApplication({ ...base, studentNo: sno(), email: mail(), primaryArchetype: "rune", secondaryArchetype: "techie", teamFitConsent: true, flexibleRole: true }, pdf(), { ip: uid() });
    const a = await db.application.findUniqueOrThrow({ where: { id: r.id } });
    users.push(a.userId);
    expect(a).toMatchObject({ skillLevel: "ADVANCED", primaryArchetype: "rune", secondaryArchetype: "techie", flexibleRole: true });
    expect(a.teamFitConsentAt).toBeInstanceOf(Date);
  });
});

describe("girişsiz başvuru", () => {
  const guestInput = (eid: string, email: string, studentNo = String(Math.floor(1e10 + Math.random() * 9e10))) => ({
    eventId: eid, studentNo, fullName: "Sentetik Ziyaretçi", phone: "05551234567", departmentId,
    grade: "2", gpa: "3.10", category: "DESIGNER", email,
  });
  const meta = () => ({ ip: `guest-${uid()}` });

  it("şifresiz başvuru sahibi, transkript ve başvuru birlikte oluşur; giriş ve şifre sıfırlama kapalıdır", async () => {
    const email = `${uid()}@ogr.balikesir.edu.tr`;
    const r = await appSvc.submitGuestApplication(guestInput(eventId, email), { name: "t.pdf", data: PDF }, meta());
    const u = await db.user.findUniqueOrThrow({ where: { email }, include: { roles: true } });
    users.push(u.id);
    expect(u.passwordHash).toBeNull();
    expect(u.roles.map((x) => x.role)).toEqual(["APPLICANT"]);
    const app = await db.application.findUniqueOrThrow({ where: { id: r.id } });
    expect((await db.fileObject.findUniqueOrThrow({ where: { id: app.transcriptFileId } })).ownerId).toBe(u.id);
    expect((await appSvc.listApplications(org, { eventId })).items.some((i) => i.id === r.id)).toBe(true);
    await expect(authSvc.login({ email, password: "HerhangiSifre123" }, {})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await authSvc.requestPasswordReset({ email }, {});
    expect(await db.oneTimeToken.count({ where: { userId: u.id } })).toBe(0);
  });

  it("kabul edilen girişsiz başvurana aktivasyon bağlantısı gider, şifre belirleyince giriş yapar", async () => {
    const eid = await newEvent();
    await db.roleAssignment.create({ data: { userId: org.id, role: "ORGANIZER", eventId: eid } });
    const o = (await loadPrincipal(org.id))!;
    const email = `${uid()}@ogr.balikesir.edu.tr`;
    const r = await appSvc.submitGuestApplication(guestInput(eid, email), { name: "t.pdf", data: PDF }, meta());
    const u = await db.user.findUniqueOrThrow({ where: { email } });
    users.push(u.id);
    await appSvc.decide(o, { applicationId: r.id, decision: "ACCEPTED", reason: "Test kabulü" });
    expect(await db.oneTimeToken.count({ where: { userId: u.id, type: "ACTIVATION" } })).toBe(1);
    const mail = await db.emailOutbox.findFirstOrThrow({ where: { toEmail: email, templateKey: "application.accepted" } });
    expect(JSON.stringify(mail.payload)).toContain("/aktivasyon?token=");
    const token = decodeURIComponent(JSON.stringify(mail.payload).match(/token=([^"&]+)/)![1]);
    await authSvc.resetPassword({ token, password: "YeniSifre12345" }, {}, "ACTIVATION");
    await expect(authSvc.login({ email, password: "YeniSifre12345" }, {})).resolves.toHaveProperty("token");
  });

  it("üniversite dışı e-posta, şifreli hesabın e-postası ve eksik/geçersiz transkript reddedilir", async () => {
    await expect(appSvc.submitGuestApplication(guestInput(eventId, `${uid()}@example.com`), { name: "t.pdf", data: PDF }, meta())).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(appSvc.submitGuestApplication(guestInput(eventId, `${uid()}@ogr.balikesir.edu.tr`), null, meta())).rejects.toMatchObject({ code: "VALIDATION" });
    const existing = await makeUser();
    users.push(existing.id);
    await expect(appSvc.submitGuestApplication(guestInput(eventId, existing.email), { name: "t.pdf", data: PDF }, meta())).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(appSvc.submitGuestApplication(guestInput(eventId, `${uid()}@ogr.balikesir.edu.tr`), { name: "t.txt", data: Buffer.from("merhaba") }, meta())).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("aynı öğrenci numarasıyla ikinci başvuruda kayıt da oluşmaz (tek transaction)", async () => {
    const { studentNo } = await applicant(eventId);
    const email = `${uid()}@ogr.balikesir.edu.tr`;
    await expect(appSvc.submitGuestApplication(guestInput(eventId, email, studentNo), { name: "t.pdf", data: PDF }, meta())).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await db.user.findUnique({ where: { email } })).toBeNull();
  });
});

describe("başvuru takip bağlantısı", () => {
  const guest = async (eid: string) => {
    const email = `${uid()}@ogr.balikesir.edu.tr`;
    const body = { eventId: eid, studentNo: String(Math.floor(1e10 + Math.random() * 9e10)), fullName: "Sentetik Ziyaretçi", phone: "05551234567", departmentId, grade: "2", gpa: "3.10", category: "DESIGNER" };
    const r = await appSvc.submitGuestApplication({ ...body, email }, { name: "t.pdf", data: PDF }, { ip: uid() });
    const app = await db.application.findUniqueOrThrow({ where: { id: r.id } });
    users.push(app.userId);
    return { ...r, email, body, app };
  };
  const meta = () => ({ ip: uid() });

  it("e-postadaki kişisel bağlantı durumu gösterir ve süre içinde güncelletir", async () => {
    const g = await guest(await newEvent());
    const mail = await db.emailOutbox.findFirstOrThrow({ where: { toEmail: g.email, templateKey: "application.received" } });
    expect((mail.payload as { url: string }).url).toContain(encodeURIComponent(g.trackToken));
    expect(await appSvc.trackApplication(g.trackToken)).toMatchObject({ status: "SUBMITTED", hasAccount: false, form: { mine: { phone: "05551234567" } } });
    await appSvc.updateTrackedApplication(g.trackToken, { ...g.body, phone: "05559998877" }, null, meta());
    await appSvc.updateTrackedApplication(g.trackToken, { ...g.body, phone: "05559998877" }, { name: "yeni.pdf", data: PDF }, meta());
    const after = await db.application.findUniqueOrThrow({ where: { id: g.id } });
    expect(after.phone).toBe("05559998877");
    expect(after.email).toBe(g.email);
    expect(after.transcriptFileId).not.toBe(g.app.transcriptFileId);
  });

  it("başka başvurunun kimliğiyle kurulan veya bozuk bağlantı reddedilir", async () => {
    const eid = await newEvent();
    const a = await guest(eid), b = await guest(eid);
    const forged = `${b.id}.${a.trackToken.split(".")[1]}`;
    for (const t of ["", b.id, forged, `${a.trackToken}x`, `${a.trackToken}.x`]) {
      await expect(appSvc.trackApplication(t)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(appSvc.updateTrackedApplication(t, b.body, null, meta())).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
  });

  it("süre bitince, karar verilince veya hesap açılınca bağlantı kişisel veri döndürmez ve düzenletmez", async () => {
    const eid = await newEvent();
    const a = await guest(eid), b = await guest(eid);
    await db.application.update({ where: { id: a.id }, data: { status: "UNDER_REVIEW" } });
    expect((await appSvc.trackApplication(a.trackToken)).form).toBeNull();
    await expect(appSvc.updateTrackedApplication(a.trackToken, a.body, null, meta())).rejects.toMatchObject({ code: "CONFLICT" });
    await db.user.update({ where: { id: b.app.userId }, data: { passwordHash: "x" } });
    expect(await appSvc.trackApplication(b.trackToken)).toMatchObject({ hasAccount: true, form: null });
    await expect(appSvc.updateTrackedApplication(b.trackToken, b.body, null, meta())).rejects.toMatchObject({ code: "FORBIDDEN" });
    const c = await guest(eid);
    await db.eventPhase.updateMany({ where: { eventId: eid, type: "APPLICATION" }, data: { endsAt: new Date(Date.now() - 1000) } });
    expect((await appSvc.trackApplication(c.trackToken)).form).toBeNull();
    await expect(appSvc.updateTrackedApplication(c.trackToken, c.body, null, meta())).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("yedeğe kalan herkese bir kez e-posta gider; seçim yeniden kesinleştirilince tekrarlanmaz", async () => {
    const eid = await newEvent({ programmer: 1, designer: 1 });
    await db.roleAssignment.create({ data: { userId: org.id, role: "ORGANIZER", eventId: eid } });
    const o = (await loadPrincipal(org.id))!;
    await guest(eid); // önce başvuran, eşit puanda tek yeri alır
    const g = await guest(eid);
    expect(await appSvc.finalizeSelection(o, eid)).toEqual({ accepted: 1, waitlisted: 1 });
    await appSvc.finalizeSelection(o, eid);
    await appSvc.decide(o, { applicationId: g.id, decision: "WAITLISTED", reason: "Yedekte kalsın" });
    expect(await db.emailOutbox.count({ where: { toEmail: g.email, templateKey: "application.waitlisted" } })).toBe(1);
    expect((await appSvc.trackApplication(g.trackToken)).status).toBe("WAITLISTED");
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
