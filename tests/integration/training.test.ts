import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loadPrincipal, type Principal } from "@/lib/authz";
import * as tr from "@/modules/training/training.service";
import * as pay from "@/modules/training/payout.service";
import * as att from "@/modules/training/attendance.service";
import { defaultEventSettings } from "@/modules/event/settings.schema";
import { cleanupUsers, makeUser, uid } from "./helpers";

const users: string[] = [];
let eventId: string, org: Principal, inst: Principal, asst: Principal, stu: Principal, stu2: Principal;
const P = async (id: string) => (await loadPrincipal(id))!;

beforeAll(async () => {
  const us = await Promise.all([1, 2, 3, 4, 5].map(() => makeUser()));
  users.push(...us.map((u) => u.id));
  eventId = (await db.event.create({ data: { slug: uid(), name: "Kamp", year: 2026, description: "-", status: "PUBLISHED", settings: defaultEventSettings } })).id;
  await db.roleAssignment.createMany({ data: [
    { userId: us[0].id, role: "ORGANIZER", eventId },
    { userId: us[3].id, role: "PARTICIPANT", eventId },
    { userId: us[4].id, role: "PARTICIPANT", eventId },
  ] });
  org = await P(us[0].id); stu = await P(us[3].id); stu2 = await P(us[4].id);
  inst = { id: us[1].id, roles: [] }; asst = { id: us[2].id, roles: [] };
});
afterAll(async () => {
  await db.payout.deleteMany({ where: { userId: { in: users } } });
  await db.event.delete({ where: { id: eventId } });
  await cleanupUsers(users);
});

async function session(minutesAgo = 60) {
  const s = await tr.createSession(org, {
    eventId, title: "Unity'ye giriş", location: "Lab 1", startsAt: new Date(Date.now() - minutesAgo * 60_000), plannedMinutes: 120,
    staff: [{ userId: inst.id, role: "INSTRUCTOR" }, { userId: asst.id, role: "ASSISTANT" }],
  });
  inst = await P(inst.id); asst = await P(asst.id);
  return s;
}

describe("eğitim", () => {
  it("eğitmen atanınca etkinlik rolü alır; program değişikliği katılımcıya bildirilir", async () => {
    const s = await session();
    expect(inst.roles.some((r) => r.role === "INSTRUCTOR" && r.eventId === eventId)).toBe(true);
    await tr.updateSession(org, { sessionId: s.id, location: "Lab 2" });
    expect(await db.notification.count({ where: { userId: stu.id, type: "training.changed" } })).toBeGreaterThan(0);
  });
  it("katılımcı soru sorar, yalnızca eğitmen cevaplar; dışarıdan biri materyal göremez", async () => {
    const s = await session();
    const q = await tr.askQuestion(stu, { sessionId: s.id, body: "Prefab nedir?" });
    await expect(tr.answerQuestion(stu2, { questionId: q.id, answer: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await tr.answerQuestion(inst, { questionId: q.id, answer: "Yeniden kullanılabilir nesne şablonu." });
    await tr.addMaterial(inst, { sessionId: s.id, title: "Slaytlar", kind: "LINK", url: "https://example.com/s" });
    const outsider = await makeUser(); users.push(outsider.id);
    await expect(tr.materials(await P(outsider.id), s.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await tr.materials(stu, s.id)).toHaveLength(1);
  });
});

describe("hakediş (kabul testleri 15-18)", () => {
  it("onaylanan süreden otomatik hesaplanır; tarife değişince onaylı hakediş korunur", async () => {
    await pay.setFeeRate(org, { eventId, staffRole: "INSTRUCTOR", hourlyRate: 1000 });
    await pay.setFeeRate(org, { eventId, staffRole: "ASSISTANT", hourlyRate: 400 });
    await pay.setFeeRate(org, { eventId, staffRole: "INSTRUCTOR", hourlyRate: 1500, userId: inst.id });
    const s = await session();
    await pay.approveDuration(org, { sessionId: s.id, actualMinutes: 90 });
    const pi = await db.payout.findFirstOrThrow({ where: { sessionId: s.id, userId: inst.id } });
    const pa = await db.payout.findFirstOrThrow({ where: { sessionId: s.id, userId: asst.id } });
    expect(pi.amount.toFixed(2)).toBe("2250.00");
    expect(pa.amount.toFixed(2)).toBe("600.00");
    await pay.setFeeRate(org, { eventId, staffRole: "INSTRUCTOR", hourlyRate: 9999, userId: inst.id });
    expect((await db.payout.findUniqueOrThrow({ where: { id: pi.id } })).amount.toFixed(2)).toBe("2250.00");
    await expect(pay.approveDuration(org, { sessionId: s.id, actualMinutes: 100 })).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("süre düzeltmesi kayıt altına alınır; ödenmiş hakediş düzeltilemez", async () => {
    const s = await session();
    await pay.approveDuration(org, { sessionId: s.id, actualMinutes: 60 });
    const po = await db.payout.findFirstOrThrow({ where: { sessionId: s.id, userId: asst.id } });
    await pay.correctPayout(org, { payoutId: po.id, newMinutes: 75, reason: "Ek uygulama süresi" });
    const adj = await db.payoutAdjustment.findFirstOrThrow({ where: { payoutId: po.id } });
    expect([adj.oldMinutes, adj.newMinutes, adj.newAmount.toFixed(2)]).toEqual([60, 75, "500.00"]);
    await pay.setPayoutStatus(org, { payoutId: po.id, status: "APPROVED" });
    await pay.setPayoutStatus(org, { payoutId: po.id, status: "PAID", note: "Havale" });
    await expect(pay.correctPayout(org, { payoutId: po.id, newMinutes: 10, reason: "Deneme düzeltme" })).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("eğitmen başkasının ücretini okuyamaz", async () => {
    const other = await db.payout.findFirstOrThrow({ where: { userId: asst.id } });
    await expect(pay.getPayout(inst, other.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await pay.myPayouts(inst)).every((x) => x.userId === inst.id)).toBe(true);
    await expect(pay.payoutReport(inst, eventId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const rep = await pay.payoutReport(org, eventId);
    expect(Number(rep.total)).toBeGreaterThan(0);
  });
});

describe("yoklama (kabul testleri 08, 09)", () => {
  it("QR ile yoklama alınır, mükerrer kayıt reddedilir", async () => {
    const s = await session(5);
    const { code } = await att.createQrCode(inst, s.id);
    await expect(att.checkInWithQr(stu, { code })).resolves.toEqual({ status: "PRESENT" });
    await expect(att.checkInWithQr(stu, { code })).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("süresi dolmuş QR reddedilir; katılımcı olmayan QR kullanamaz", async () => {
    const s = await session(5);
    const { code } = await att.createQrCode(inst, s.id);
    await expect(att.checkInWithQr(inst, { code })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await db.attendanceCode.updateMany({ where: { sessionId: s.id }, data: { expiresAt: new Date(Date.now() - 1) } });
    await expect(att.checkInWithQr(stu2, { code })).rejects.toMatchObject({ code: "VALIDATION" });
  });
  it("manuel değişiklik geçmişe yazılır; devam oranı ve uyarı hesaplanır; öğrenci yalnız kendini görür", async () => {
    const s = await session(5);
    await att.markAttendance(inst, { sessionId: s.id, userId: stu2.id, status: "ABSENT" });
    await att.markAttendance(inst, { sessionId: s.id, userId: stu2.id, status: "EXCUSED", reason: "Rapor" });
    const h = await att.attendanceHistory(org, s.id);
    expect(h.find((x) => x.userId === stu2.id)?.changes).toHaveLength(1);
    const sum = await att.attendanceSummary(stu2, eventId);
    expect(sum.excused).toBe(1);
    expect(sum.meetsRequirement).toBe(false);
    await expect(att.attendanceSummary(stu2, eventId, stu.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const warned = await att.sendAttendanceWarnings(org, eventId);
    expect(warned.some((w) => w.userId === stu2.id)).toBe(true);
  });
});
