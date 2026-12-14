import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loadPrincipal, type Principal } from "@/lib/authz";
import * as ev from "@/modules/event/event.service";
import { campView } from "@/modules/training/training.service";
import { eventAuditLog, yearComparison } from "@/modules/report/report.service";
import { budgetBoard } from "@/modules/budget/budget.service";
import { payoutBoard } from "@/modules/training/payout.service";
import { eventTickets } from "@/modules/jam/jam.service";
import { mediaFeed } from "@/modules/media/media.service";
import { cleanupUsers, makeUser, uid } from "./helpers";

let admin: Principal, org: Principal, participant: Principal, outsider: Principal;
let eventId = "";
const users: string[] = [];

beforeAll(async () => {
  const [a, o, p, x] = await Promise.all([makeUser(), makeUser(), makeUser(), makeUser()]);
  users.push(a.id, o.id, p.id, x.id);
  await db.roleAssignment.create({ data: { userId: a.id, role: "SYSTEM_ADMIN" } });
  admin = (await loadPrincipal(a.id))!;
  const e = await ev.createEvent(admin, { slug: uid(), name: "Ekran Testi", year: 2030, description: "Test" });
  eventId = e.id;
  await db.roleAssignment.createMany({ data: [{ userId: o.id, role: "ORGANIZER", eventId }, { userId: p.id, role: "PARTICIPANT", eventId }] });
  [org, participant, outsider] = await Promise.all([loadPrincipal(o.id), loadPrincipal(p.id), loadPrincipal(x.id)]) as Principal[];
});
afterAll(async () => {
  await db.event.deleteMany({ where: { id: eventId } });
  await cleanupUsers(users);
});

describe("yeni yönetim ekranları: yetki ve iş kuralları", () => {
  it("başvuru kriterleri ağırlıklarıyla kaydedilir; mükerrer ad reddedilir", async () => {
    await ev.setSelectionCriteria(org, { eventId, criteria: [{ name: "Motivasyon", weight: 60, maxScore: 10 }, { name: "Deneyim", weight: 40, maxScore: 10 }] });
    expect((await ev.eventConfig(org, eventId)).criteria.map((c) => c.name)).toEqual(["Motivasyon", "Deneyim"]);
    await expect(ev.setSelectionCriteria(org, { eventId, criteria: [{ name: "A1", weight: 1, maxScore: 10 }, { name: "a1", weight: 1, maxScore: 10 }] })).rejects.toThrow();
  });

  it("dinamik başvuru alanı: seçim alanı seçeneksiz reddedilir, anahtar tekrarı engellenir", async () => {
    await expect(ev.addFormField(org, { eventId, key: "tur", label: "Tür", type: "SELECT" })).rejects.toThrow();
    await ev.addFormField(org, { eventId, key: "tur", label: "Tür", type: "SELECT", options: ["A", "B"] });
    await expect(ev.addFormField(org, { eventId, key: "tur", label: "Tür 2", type: "TEXT" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("organizatör ekranları yetkisiz kullanıcıya kapalı (IDOR yok)", async () => {
    for (const fn of [() => ev.eventConfig(outsider, eventId), () => budgetBoard(participant, eventId), () => payoutBoard(participant, eventId), () => eventAuditLog(participant, eventId), () => eventTickets(outsider, eventId)])
      await expect(fn()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(yearComparison(participant)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("denetim kaydı kritik işlemleri içerir ve yıllar arası rapor organizatörün etkinlikleriyle sınırlıdır", async () => {
    const log = await eventAuditLog(org, eventId);
    expect(log.some((l) => l.action === "selection.criteria")).toBe(true);
    const years = await yearComparison(org);
    expect(years.map((y) => y.year)).toEqual([2030]);
  });

  it("kamp görünümü yalnızca katılımcıya açık", async () => {
    await expect(campView(participant, eventId)).resolves.toEqual([]);
    await expect(campView(outsider, eventId)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("galeri akışı ziyaretçiye yalnızca herkese açık içeriği gösterir", async () => {
    const feed = await mediaFeed(null, { eventId });
    expect(feed.items.every((i) => i.visibility === "PUBLIC" && i.status === "VISIBLE")).toBe(true);
  });
});
