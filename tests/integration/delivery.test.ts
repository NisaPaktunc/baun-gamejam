import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { strToU8, zipSync } from "fflate";
import sharp from "sharp";
import { db } from "@/lib/db";
import { loadPrincipal, type Principal } from "@/lib/authz";
import { readFileFor, uploadFile } from "@/modules/files/files.service";
import { createPost, moderatePost } from "@/modules/media/media.service";
import { addMaterial, createSession, updateSession } from "@/modules/training/training.service";
import { saveGame, submitVersion, finalizeVersion, publishGame, getGamePage } from "@/modules/jam/game.service";
import { eventTeam, inviteStaff, removeStaff } from "@/modules/users/users.service";
import { emailTemplates, outboxStatus, resetEmailTemplate, retryFailedEmails, saveEmailTemplate } from "@/modules/notify/notify.service";
import { processOutbox } from "@/modules/notify/outbox-worker";
import { createMailer } from "@/modules/notify/mailer";
import { certificateTemplates, renderPdf, saveCertificateTemplate } from "@/modules/certificate/certificate.service";
import { eventReportPdf } from "@/modules/report/report-pdf";
import { addDepartment, addFaculty, listFaculties, removeDepartment, removeFaculty } from "@/modules/faculty/faculty.service";
import { purgeExpiredData } from "@/modules/maintenance/retention.service";
import { createSession as openSession, revokeOtherSessions, validateSession } from "@/modules/auth/session.repo";
import { assertEventWritable } from "@/modules/event/event.service";
import { defaultEventSettings } from "@/modules/event/settings.schema";
import { cleanupUsers, makeUser, uid } from "./helpers";

const users: string[] = [];
let eventId: string, teamId: string;
let org: Principal, stu: Principal, mate: Principal, inst: Principal, outsider: Principal, admin: Principal;
let PNG: Buffer;
const P = async (id: string) => (await loadPrincipal(id))!;
const h = 3600_000;

beforeAll(async () => {
  PNG = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#7c3aed" } }).png().toBuffer();
  const made = await Promise.all(Array.from({ length: 6 }, () => makeUser()));
  users.push(...made.map((u) => u.id));
  const [o, s, m, i, x, a] = users;
  eventId = (await db.event.create({ data: { slug: uid(), name: "Teslim Testi", year: 2031, description: "x", status: "PUBLISHED", settings: defaultEventSettings, phases: { create: { type: "JAM", startsAt: new Date(Date.now() - h), endsAt: new Date(Date.now() + h) } }, jamTheme: { create: { theme: "Test", revealAt: new Date(Date.now() - h), submissionEnd: new Date(Date.now() + h) } } } })).id;
  await db.roleAssignment.createMany({ data: [{ userId: o, role: "ORGANIZER", eventId }, { userId: s, role: "PARTICIPANT", eventId }, { userId: m, role: "PARTICIPANT", eventId }, { userId: i, role: "INSTRUCTOR", eventId }, { userId: a, role: "SYSTEM_ADMIN" }] });
  teamId = (await db.team.create({ data: { eventId, name: "T", members: { create: [s, m].map((userId) => ({ eventId, userId, category: "PROGRAMMER" })) } } })).id;
  [org, stu, mate, inst, outsider, admin] = await Promise.all([o, s, m, i, x, a].map(P));
});
afterAll(async () => {
  await db.emailOutbox.deleteMany({ where: { eventId } });
  await db.game.deleteMany({ where: { eventId } });
  await db.event.delete({ where: { id: eventId } });
  await db.fileObject.deleteMany({ where: { ownerId: { in: users } } });
  await cleanupUsers(users);
});

const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: "NOT_FOUND" });

describe("dosya erişimi", () => {
  it("etkinliğe özel ve gizlenen galeri görseli bağlantıyla da açılmaz", async () => {
    const f = await uploadFile(stu, "media", { name: "a.png", data: PNG });
    const post = await createPost(stu, { eventId, fileId: f.id, visibility: "EVENT" });
    expect((await readFileFor(mate, f.id)).cache).toBe("private");
    await denied(readFileFor(null, f.id));
    await denied(readFileFor(outsider, f.id));
    await db.mediaPost.update({ where: { id: post.id }, data: { visibility: "PUBLIC" } });
    expect((await readFileFor(null, f.id)).cache).toBe("revalidate");
    await moderatePost(org, post.id, "HIDDEN", "uygunsuz");
    await denied(readFileFor(mate, f.id));
    expect((await readFileFor(org, f.id)).data.length).toBeGreaterThan(0);
  });

  it("eğitim materyalini katılımcı indirir, dışarıdan biri indiremez", async () => {
    const s = await createSession(org, { eventId, title: "Oturum", location: "Lab", startsAt: new Date(), plannedMinutes: 60, staff: [{ userId: inst.id, role: "INSTRUCTOR" }] });
    const doc = await PDFDocument.create(); doc.addPage();
    const f = await uploadFile(inst, "material", { name: "ders.pdf", data: Buffer.from(await doc.save()) });
    await denied(readFileFor(stu, f.id));
    await addMaterial(inst, { sessionId: s.id, title: "Ders notu", kind: "PDF", fileId: f.id });
    expect((await readFileFor(stu, f.id)).meta.mime).toBe("application/pdf");
    await denied(readFileFor(outsider, f.id));
    await expect(readFileFor(null, f.id)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("depoda bulunmayan dosya sunucu hatası değil, bulunamadı döner", async () => {
    const f = await db.fileObject.create({ data: { ownerId: stu.id, visibility: "PRIVATE", storageKey: `yok/${uid()}`, originalName: "x", mime: "application/pdf", size: 1, sha256: "x" } });
    await denied(readFileFor(stu, f.id));
  });
});

describe("oyun kaydı", () => {
  it("takım arkadaşı görselleri kaybetmeden günceller; paket yayınlanınca herkese açılır", async () => {
    const base = { teamId, title: "Oyun", description: "Yeterince uzun açıklama", genre: "Aksiyon", engine: "Godot" };
    const [cover, shot] = await Promise.all([uploadFile(stu, "image", { name: "k.png", data: PNG }), uploadFile(stu, "image", { name: "s.png", data: PNG })]);
    const g = await saveGame(stu, { ...base, coverFileId: cover.id, screenshotFileIds: [shot.id], credits: [{ userId: mate.id, role: "Ses" }], repoUrl: "https://github.com/a/b" });
    await saveGame(mate, { ...base, title: "Yeni ad", coverFileId: cover.id });
    const page = await getGamePage(mate, g.slug);
    expect(page).toMatchObject({ title: "Yeni ad", repoUrl: null, screenshots: [{ fileId: shot.id }] });
    expect(page.credits).toHaveLength(1);

    const bad = await uploadFile(stu, "gamebuild", { name: "b.zip", data: Buffer.from(zipSync({ "oyun.exe": strToU8("x") })) });
    await expect(submitVersion(stu, { gameId: g.id, buildFileId: bad.id, isHtml5: true })).rejects.toThrow(/index\.html/);
    const v = await submitVersion(stu, { gameId: g.id, buildFileId: bad.id });
    await denied(readFileFor(outsider, bad.id));
    expect((await readFileFor(mate, bad.id)).data.length).toBeGreaterThan(0);
    await finalizeVersion(stu, g.id, v.id);
    await publishGame(org, g.id);
    expect((await readFileFor(null, bad.id)).meta.id).toBe(bad.id);
  });
});

describe("ekip yönetimi", () => {
  it("organizatör e-postayla jüri ekler: şifresiz hesap ve aktivasyon e-postası oluşur, tekrar eklenemez", async () => {
    const email = `${uid()}@example.com`;
    const input = { eventId, email, fullName: "Davetli Jüri", role: "JURY" };
    await expect(inviteStaff(stu, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await inviteStaff(org, input)).toEqual({ created: true });
    const u = await db.user.findUniqueOrThrow({ where: { email }, include: { roles: true } });
    users.push(u.id);
    expect(u.passwordHash).toBeNull();
    expect(u.roles).toMatchObject([{ role: "JURY", eventId }]);
    const mail = await db.emailOutbox.findFirstOrThrow({ where: { eventId, toEmail: email } });
    expect((mail.payload as { url: string }).url).toContain("/aktivasyon?token=");
    await expect(inviteStaff(org, input)).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await eventTeam(org, eventId)).find((x) => x.id === u.id)).toMatchObject({ activated: false });
    await removeStaff(org, { eventId, userId: u.id, role: "JURY" });
    await expect(removeStaff(org, { eventId, userId: org.id, role: "ORGANIZER" })).rejects.toThrow("son organizatörü");
  });
});

describe("e-posta kuyruğu ve şablonlar", () => {
  const sent: { to: string; subject: string; text: string }[] = [];
  const mailer = { send: async (m: { to: string; subject: string; text: string }) => void sent.push(m) };
  beforeEach(() => { sent.length = 0; });
  const queue = (toEmail: string) => db.emailOutbox.create({ data: { toEmail, eventId, templateKey: "application.received", payload: { name: "Ada", event: "Kamp" }, createdAt: new Date(0) } });

  it("etkinliğin kendi şablonu kullanılır; bilinmeyen alan reddedilir; varsayılana dönülür", async () => {
    await expect(saveEmailTemplate(org, { eventId, key: "application.received", subject: "Konu", body: "Merhaba {{sifre}} deneme" })).rejects.toThrow("{{sifre}}");
    await expect(saveEmailTemplate(org, { eventId, key: "application.accepted", subject: "Konu", body: "Bağlantısız kabul metni" })).rejects.toThrow("{{url}}");
    await expect(saveEmailTemplate(stu, { eventId, key: "application.received", subject: "Konu", body: "Yeterince uzun" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await saveEmailTemplate(org, { eventId, key: "application.received", subject: "Özel konu {{event}}", body: "Selam {{name}}, aldık." });
    const to = `${uid()}@example.com`;
    await queue(to);
    await processOutbox(mailer, 50);
    expect(sent.find((m) => m.to === to)).toMatchObject({ subject: "Özel konu Kamp", text: "Selam Ada, aldık." });
    await resetEmailTemplate(org, eventId, "application.received");
    expect((await emailTemplates(org, eventId)).every((t) => !t.custom)).toBe(true);
  });

  it("SMTP yoksa üretimde gönderildi sayılmaz; başarısızlar panelden yeniden denenir", async () => {
    const env = process.env as Record<string, string | undefined>;
    const old = env.NODE_ENV;
    env.NODE_ENV = "production";
    try { expect(createMailer()).toBeNull(); } finally { env.NODE_ENV = old; }
    const row = await queue(`${uid()}@example.com`);
    expect(await processOutbox(null)).toEqual({ sent: 0, failed: 0 });
    expect((await db.emailOutbox.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("PENDING");
    await db.emailOutbox.update({ where: { id: row.id }, data: { status: "FAILED", attempts: 5, lastError: "bağlantı yok" } });
    const st = await outboxStatus(org, eventId);
    expect(st.failed).toBe(1);
    expect(st.errors[0].toEmail).toContain("…@");
    expect(await retryFailedEmails(org, eventId)).toBe(1);
  });

  it("demo hesaplarının uydurma adreslerine e-posta gönderilmez", async () => {
    const real = `${uid()}@ogr.balikesir.edu.tr`, demo = `demo-${uid()}@ogr.balikesir.edu.tr`;
    await db.emailOutbox.createMany({ data: [real, demo].map((toEmail) => ({ toEmail, templateKey: "application.received", payload: { name: "A", event: "E", url: "http://x" }, eventId })) });
    const sent: string[] = [];
    await processOutbox({ send: async (m) => void sent.push(m.to) }, 50);
    expect(sent).toContain(real);
    expect(sent).not.toContain(demo);
    expect(await db.emailOutbox.count({ where: { toEmail: demo } })).toBe(0);
  });
});

describe("belgeler ve rapor", () => {
  it("belge metni özelleşir; uzun metin PDF'e sığar", async () => {
    await saveCertificateTemplate(org, { eventId, type: "PARTICIPANT", title: "Özel Belge", body: "{{event}} kampını tamamlamıştır." });
    expect((await certificateTemplates(org, eventId)).find((t) => t.type === "PARTICIPANT")).toMatchObject({ title: "Özel Belge" });
    await expect(saveCertificateTemplate(stu, { eventId, type: "JURY", title: "abc", body: "yeterince uzun" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const pdf = await renderPdf({ title: "Çok uzun bir belge başlığı ".repeat(4), name: "Ğüşiöç Adı", body: "uzun metin ".repeat(45), serial: "A", color: "#7c3aed", verifyUrl: "https://example.com" });
    expect((await PDFDocument.load(pdf)).getPageCount()).toBe(1);
  });
  it("PDF rapor yalnızca yetkiliye üretilir", async () => {
    await expect(eventReportPdf(stu, eventId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await PDFDocument.load(await eventReportPdf(org, eventId))).getTitle()).toContain("Teslim Testi");
  });
});

describe("yönetim ve bakım", () => {
  it("fakülte ve bölümü yalnızca yönetici düzenler; dolu fakülte silinmez", async () => {
    await expect(addFaculty(org, { name: "X" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const name = `Fakülte ${uid()}`;
    await addFaculty(admin, { name });
    await expect(addFaculty(admin, { name })).rejects.toMatchObject({ code: "CONFLICT" });
    const get = async () => (await listFaculties(admin)).find((f) => f.name === name);
    const f = (await get())!;
    await addDepartment(admin, { facultyId: f.id, name: "Bölüm" });
    await expect(removeFaculty(admin, f.id)).rejects.toThrow("bölümlerini");
    await removeDepartment(admin, (await get())!.departments[0].id);
    await removeFaculty(admin, f.id);
    expect(await get()).toBeUndefined();
  });

  it("süresi onaylanmış oturumun zamanı değişmez, başlığı değişir", async () => {
    const s = await createSession(org, { eventId, title: "Onaylı", location: "Lab", startsAt: new Date(), plannedMinutes: 60, staff: [{ userId: inst.id, role: "INSTRUCTOR" }] });
    await db.trainingSession.update({ where: { id: s.id }, data: { approvedAt: new Date() } });
    await updateSession(org, { sessionId: s.id, title: "Yeni başlık" });
    expect(await db.trainingStaff.count({ where: { sessionId: s.id } })).toBe(1);
    await expect(updateSession(org, { sessionId: s.id, plannedMinutes: 90 })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("diğer oturumlar kapanır, bu oturum açık kalır; süresi geçmiş oturum temizlenir", async () => {
    const [here, there] = [await openSession(stu.id, {}), await openSession(stu.id, {})];
    await revokeOtherSessions(stu.id, (await validateSession(here))!.sessionId);
    expect(await validateSession(there)).toBeNull();
    expect(await validateSession(here)).not.toBeNull();
    const old = await db.session.create({ data: { userId: stu.id, tokenHash: uid(), expiresAt: new Date(Date.now() - 90 * 24 * h) } });
    await purgeExpiredData();
    expect(await db.session.findUnique({ where: { id: old.id } })).toBeNull();
  });

  it("arşivlenmiş etkinlik değiştirilemez", async () => {
    const e = await db.event.create({ data: { slug: uid(), name: "Arşiv", year: 2020, description: "x", status: "ARCHIVED", settings: defaultEventSettings } });
    await expect(assertEventWritable(e.id)).rejects.toMatchObject({ code: "CONFLICT" });
    await db.event.delete({ where: { id: e.id } });
  });
});
