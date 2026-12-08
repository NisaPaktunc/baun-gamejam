import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loadPrincipal, type Principal } from "@/lib/authz";
import * as ev from "@/modules/event/event.service";
import { cleanupUsers, makeUser, uid } from "./helpers";

let admin: Principal, org: Principal, outsider: Principal;
const users: string[] = [];
const events: string[] = [];
const theme = (eventId: string, primaryColor = "#4f46e5") => ({
  eventId, primaryColor, secondaryColor: "#f59e0b", fontFamily: "Inter",
  layout: { sections: ["hero", "countdown", "faq"], heroStyle: "centered" },
});

beforeAll(async () => {
  const [a, o, x] = await Promise.all([makeUser(), makeUser(), makeUser()]);
  users.push(a.id, o.id, x.id);
  await db.roleAssignment.create({ data: { userId: a.id, role: "SYSTEM_ADMIN" } });
  admin = (await loadPrincipal(a.id))!;
  outsider = (await loadPrincipal(x.id))!;
  const e = await ev.createEvent(admin, { slug: uid(), name: "Kamp 2026", year: 2026, description: "Test" });
  events.push(e.id);
  await db.roleAssignment.create({ data: { userId: o.id, role: "ORGANIZER", eventId: e.id } });
  org = (await loadPrincipal(o.id))!;
});
afterAll(async () => {
  await db.event.deleteMany({ where: { id: { in: events } } });
  await cleanupUsers(users);
});

describe("etkinlik yaşam döngüsü", () => {
  it("yetkisiz kullanıcı etkinlik oluşturamaz/düzenleyemez", async () => {
    await expect(ev.createEvent(org, { slug: uid(), name: "X", year: 2026, description: "-" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(ev.updateEvent(outsider, { eventId: events[0], name: "Hack" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("tema olmadan yayınlanamaz; taslak herkese görünmez", async () => {
    await expect(ev.setStatus(org, { eventId: events[0], status: "PUBLISHED" })).rejects.toMatchObject({ code: "VALIDATION" });
    const slug = (await db.event.findUniqueOrThrow({ where: { id: events[0] } })).slug;
    await expect(ev.getEventPage(null, slug)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(ev.getEventPage(org, slug)).resolves.toMatchObject({ status: "DRAFT" });
  });
  it("hatalı takım ayarı kaydedilmez", async () => {
    const s = ev.parseSettings((await db.event.findUniqueOrThrow({ where: { id: events[0] } })).settings);
    s.teams.count = 99;
    await expect(ev.updateSettings(org, { eventId: events[0], settings: s })).rejects.toThrow();
  });
  it("tema sürümlenir; yeni sürüm eskisini değiştirmez ve ön izlenebilir", async () => {
    await ev.createThemeVersion(org, theme(events[0]), { activate: true });
    await ev.createThemeVersion(org, theme(events[0], "#000000"));
    await ev.setStatus(org, { eventId: events[0], status: "PUBLISHED" });
    const slug = (await db.event.findUniqueOrThrow({ where: { id: events[0] } })).slug;
    expect((await ev.getEventPage(null, slug)).theme?.primaryColor).toBe("#4f46e5");
    expect((await ev.getEventPage(null, slug, 2)).theme?.primaryColor).toBe("#4f46e5"); // ziyaretçi ön izleyemez
    expect((await ev.getEventPage(org, slug, 2)).theme?.primaryColor).toBe("#000000");
  });
  it("ayarlar kopyalanır; yeni etkinliğin teması eskisini etkilemez (kabul testi 20)", async () => {
    await ev.addFaq(org, { eventId: events[0], question: "Kimler katılabilir?", answer: "BAÜN öğrencileri" });
    const copy = await ev.createEvent(admin, { slug: uid(), name: "Kamp 2027", year: 2027, description: "-", copyFromEventId: events[0] });
    events.push(copy.id);
    expect(await db.faqItem.count({ where: { eventId: copy.id } })).toBe(1);
    await ev.createThemeVersion(admin, theme(copy.id, "#ff0000"), { activate: true });
    const old = await db.eventTheme.findFirstOrThrow({ where: { eventId: events[0], isActive: true } });
    expect(old.primaryColor).toBe("#4f46e5");
  });
  it("arşivlenen etkinlik değiştirilemez ve geri alınamaz", async () => {
    await ev.setStatus(org, { eventId: events[0], status: "ARCHIVED" });
    await expect(ev.updateEvent(org, { eventId: events[0], name: "Değişti" })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(ev.createThemeVersion(org, theme(events[0]))).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(ev.setStatus(org, { eventId: events[0], status: "PUBLISHED" })).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("başka etkinliğin SSS kaydı silinemez (IDOR)", async () => {
    const f = await ev.addFaq(admin, { eventId: events[1], question: "Soru?", answer: "Cevap" });
    const other = await ev.createEvent(admin, { slug: uid(), name: "Diğer", year: 2027, description: "-" });
    events.push(other.id);
    await expect(ev.removeFaq(admin, { eventId: other.id, id: f.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
