import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { zipSync, strToU8 } from "fflate";
import { db } from "@/lib/db";
import { loadPrincipal, type Principal } from "@/lib/authz";
import * as ann from "@/modules/announce/announce.service";
import * as media from "@/modules/media/media.service";
import * as cert from "@/modules/certificate/certificate.service";
import * as budget from "@/modules/budget/budget.service";
import * as archive from "@/modules/archive/archive.service";
import * as report from "@/modules/report/report.service";
import { uploadFile } from "@/modules/files/files.service";
import { loadBuild } from "@/modules/play/play";
import { defaultEventSettings } from "@/modules/event/settings.schema";
import { cleanupUsers, makeUser, uid } from "./helpers";

const users: string[] = [];
let eventId: string, slug: string, org: Principal, stu: Principal, outsider: Principal, imgId: string;
const P = async (id: string) => (await loadPrincipal(id))!;
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201e221bc330000000049454e44ae426082", "hex");

beforeAll(async () => {
  const [o, s, x] = await Promise.all([makeUser(), makeUser(), makeUser()]);
  users.push(o.id, s.id, x.id);
  slug = uid();
  eventId = (await db.event.create({ data: { slug, name: "Kamp 2025", year: 2025, description: "Arşiv testi", status: "PUBLISHED", settings: { ...defaultEventSettings, certificates: { participantMinAttendancePercent: 0, requireSubmission: false } } } })).id;
  await db.roleAssignment.createMany({ data: [{ userId: o.id, role: "ORGANIZER", eventId }, { userId: s.id, role: "PARTICIPANT", eventId }] });
  [org, stu, outsider] = await Promise.all([P(o.id), P(s.id), P(x.id)]);
  imgId = (await uploadFile(stu, "media", { name: "foto.png", data: PNG })).id;
});
afterAll(async () => {
  await db.certificate.deleteMany({ where: { eventId } });
  await db.event.delete({ where: { id: eventId } });
  await db.fileObject.deleteMany({ where: { ownerId: { in: users } } });
  await cleanupUsers(users);
});

describe("duyurular", () => {
  it("planlı duyuru zamanı gelince yalnızca hedef role ulaşır, bir kez", async () => {
    await ann.createAnnouncement(org, { eventId, title: "Yarın eğitim var", body: "Saat 10'da Lab 1.", audience: ["PARTICIPANT"], publishAt: new Date(Date.now() + 3600_000) });
    expect(await db.notification.count({ where: { userId: stu.id, type: "announcement" } })).toBe(0);
    await ann.deliverAnnouncements(new Date(Date.now() + 2 * 3600_000));
    await ann.deliverAnnouncements(new Date(Date.now() + 3 * 3600_000));
    expect(await db.notification.count({ where: { userId: stu.id, type: "announcement" } })).toBe(1);
    expect(await db.notification.count({ where: { userId: org.id, type: "announcement" } })).toBe(0);
    await expect(ann.createAnnouncement(stu, { eventId, title: "x".repeat(5), body: "y", audience: ["PARTICIPANT"] })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("medya", () => {
  it("etkinliğe özel paylaşım dışarıdan görünmez; şikâyet eşiğinde gizlenir; moderatör geri açar", async () => {
    const post = await media.createPost(stu, { eventId, fileId: imgId, caption: "Kamp ilk gün", visibility: "EVENT", tagUserIds: [org.id] });
    expect((await media.listPosts(outsider, { eventId })).items).toHaveLength(0);
    expect((await media.listPosts(stu, { eventId })).items).toHaveLength(1);
    await expect(media.toggleLike(outsider, post.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await media.toggleLike(stu, post.id)).toEqual({ liked: true });
    const reporters = await Promise.all([1, 2, 3].map(() => makeUser()));
    users.push(...reporters.map((r) => r.id));
    await db.roleAssignment.createMany({ data: reporters.map((r) => ({ userId: r.id, role: "PARTICIPANT" as const, eventId })) });
    for (const r of reporters) await media.reportPost(await P(r.id), post.id, "uygunsuz");
    expect((await db.mediaPost.findUniqueOrThrow({ where: { id: post.id } })).status).toBe("HIDDEN");
    expect((await media.listPosts(stu, { eventId })).items).toHaveLength(0);
    await media.moderatePost(org, post.id, "VISIBLE", "İncelendi, uygun");
    expect((await media.listPosts(stu, { eventId })).items).toHaveLength(1);
  });
  it("başkasının görselini paylaşamaz", async () => {
    await expect(media.createPost(org, { eventId, fileId: imgId })).rejects.toMatchObject({ code: "VALIDATION" });
  });
});

describe("sertifika (kabul testi 22)", () => {
  it("koşula göre üretilir, PDF oluşur, QR ile doğrulanır; iptal edilen belge geçersizdir", async () => {
    expect((await cert.issueCertificates(org, eventId)).created).toBe(await db.roleAssignment.count({ where: { eventId, role: "PARTICIPANT" } }));
    expect((await cert.issueCertificates(org, eventId)).created).toBe(0);
    const c = await db.certificate.findFirstOrThrow({ where: { eventId, userId: stu.id } });
    const pdf = await cert.certificatePdf(stu, c.id);
    expect((await PDFDocument.load(pdf)).getPageCount()).toBe(1);
    await expect(cert.certificatePdf(outsider, c.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await cert.verifyCertificate(c.serial)).toMatchObject({ valid: true });
    await cert.revokeCertificate(org, c.id, "Hatalı düzenlendi");
    expect(await cert.verifyCertificate(c.serial)).toMatchObject({ valid: false, reason: "REVOKED" });
    await expect(cert.certificatePdf(stu, c.id)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("bütçe ve rapor", () => {
  it("gelir/gider ve sponsor nakdi bakiyeye yansır; yetkisiz göremez", async () => {
    await db.sponsor.create({ data: { eventId, name: "Sentetik A.Ş.", category: "Altın", cashAmount: 5000 } });
    await budget.addBudgetEntry(org, { eventId, type: "EXPENSE", category: "Yemek", amount: 1200.5, date: new Date() });
    const s = await budget.budgetSummary(org, eventId);
    expect(s.balance.toFixed(2)).toBe("3799.50");
    await expect(budget.budgetSummary(stu, eventId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(budget.addOrganizerTask(org, { eventId, title: "Afiş", assigneeId: stu.id })).rejects.toMatchObject({ code: "VALIDATION" });
    const d = await report.eventDashboard(org, eventId);
    expect(d.budget.EXPENSE).toBe(1200.5);
    expect(await report.dashboardCsv(org, eventId)).toContain("Bütçe");
  });
});

describe("arşiv", () => {
  it("yalnızca arşivlenmiş etkinlik görünür ve kişisel veri içermez", async () => {
    await expect(archive.getArchive(slug)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await db.event.update({ where: { id: eventId }, data: { status: "ARCHIVED" } });
    const a = await archive.getArchive(slug);
    const json = JSON.stringify(a);
    const u = await db.user.findUniqueOrThrow({ where: { id: stu.id } });
    expect(json).not.toContain(u.email);
    expect(json).not.toMatch(/studentNo|phone|gpa|transcript|email/);
    expect(a.organizers).toHaveLength(1);
    expect((await archive.searchArchive({ year: 2025 })).some((e) => e.slug === slug)).toBe(true);
  });
});

describe("HTML5 derleme", () => {
  it("zip içinden dosya okunur; HTML5 olmayan sürüm servis edilmez", async () => {
    const zip = Buffer.from(zipSync({ "oyun/index.html": strToU8("<h1>oyun</h1>"), "oyun/main.js": strToU8("1") }));
    const f = await uploadFile(stu, "gamebuild", { name: "oyun.zip", data: zip });
    const team = await db.team.create({ data: { eventId, name: `T ${uid()}` } });
    const game = await db.game.create({ data: { eventId, teamId: team.id, slug: uid(), title: "O", description: "-", genre: "g", engine: "e" } });
    const v = await db.gameVersion.create({ data: { gameId: game.id, version: 1, buildFileId: f.id, isHtml5: true, submittedById: stu.id } });
    const files = await loadBuild(v.id);
    expect(Object.keys(files!).sort()).toEqual(["index.html", "main.js"]);
    const v2 = await db.gameVersion.create({ data: { gameId: game.id, version: 2, buildFileId: f.id, isHtml5: false, submittedById: stu.id } });
    expect(await loadBuild(v2.id)).toBeNull();
    await db.game.delete({ where: { id: game.id } });
  });
});
