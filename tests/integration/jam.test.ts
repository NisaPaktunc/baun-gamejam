import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loadPrincipal, type Principal } from "@/lib/authz";
import * as creative from "@/modules/team/creative.service";
import * as team from "@/modules/team/team.service";
import * as jam from "@/modules/jam/jam.service";
import * as game from "@/modules/jam/game.service";
import * as jury from "@/modules/jury/jury.service";
import { defaultEventSettings } from "@/modules/event/settings.schema";
import { cleanupUsers, makeUser, uid } from "./helpers";

const users: string[] = [];
let eventId: string, org: Principal, departmentId: string, fileId: string;
const P = async (id: string) => (await loadPrincipal(id))!;
const H = 3600_000;

async function participant(category: "PROGRAMMER" | "DESIGNER") {
  const u = await makeUser();
  users.push(u.id);
  await db.roleAssignment.create({ data: { userId: u.id, role: "PARTICIPANT", eventId } });
  await db.application.create({
    data: { eventId, userId: u.id, studentNo: uid(), fullName: "S", phone: "05550000000", email: u.email, departmentId, grade: 2, gpa: "3.00", category, transcriptFileId: fileId, status: "ACCEPTED", invitation: { create: { deadline: new Date(Date.now() + H), status: "CONFIRMED" } } },
  });
  return P(u.id);
}

let parts: Principal[] = [];

beforeAll(async () => {
  const o = await makeUser(); users.push(o.id);
  departmentId = (await db.faculty.create({ data: { name: `F ${uid()}`, departments: { create: { name: "B" } } }, include: { departments: true } })).departments[0].id;
  fileId = (await db.fileObject.create({ data: { ownerId: o.id, visibility: "PRIVATE", storageKey: `t/${uid()}`, originalName: "t.pdf", mime: "application/pdf", size: 1, sha256: "x" } })).id;
  eventId = (await db.event.create({
    data: {
      slug: uid(), name: "Jam", year: 2026, description: "-", status: "PUBLISHED",
      settings: { ...defaultEventSettings, quotas: { programmer: 4, designer: 2 }, teams: { count: 2, programmersPerTeam: 2, designersPerTeam: 1 } },
      phases: { create: [{ type: "JAM", startsAt: new Date(Date.now() + H), endsAt: new Date(Date.now() + 3 * H) }, { type: "RESULTS", startsAt: new Date(Date.now() + 10 * H), endsAt: new Date(Date.now() + 20 * H) }] },
    },
  })).id;
  await db.roleAssignment.create({ data: { userId: o.id, role: "ORGANIZER", eventId } });
  org = await P(o.id);
  parts = [];
  for (const c of ["PROGRAMMER", "PROGRAMMER", "PROGRAMMER", "DESIGNER", "DESIGNER"] as const) parts.push(await participant(c));
});
afterAll(async () => {
  await db.application.deleteMany({ where: { eventId } });
  await db.game.deleteMany({ where: { eventId } });
  await db.event.delete({ where: { id: eventId } });
  await db.fileObject.deleteMany({ where: { ownerId: { in: users } } });
  await cleanupUsers(users);
});

describe("yaratıcı girdi ve takımlar", () => {
  it("yetersiz programcıda takım üretilmez (kabul testi 10)", async () => {
    await expect(team.previewTeams(org, eventId)).rejects.toMatchObject({ code: "CONFLICT" });
    parts.push(await participant("PROGRAMMER"));
  });
  it("girdiler takım kurulana kadar gizli, sonra yalnızca takım içinde görünür (gereksinim 09)", async () => {
    await creative.saveCreativeInputs(parts[0], { eventId, inputs: [{ kind: "concept", index: 0, value: "zaman" }, { kind: "color", index: 0, value: "#ff00aa" }] });
    await expect(creative.saveCreativeInputs(parts[0], { eventId, inputs: [{ kind: "concept", index: 5, value: "x" }] })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(creative.getCreativeInputs(parts[1], eventId, parts[0].id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const g = await team.previewTeams(org, eventId, "sabit-tohum");
    expect((g.insights as { reasons: string[] }[])[0].reasons.length).toBeGreaterThan(0);
    await team.applyGeneration(org, g.id);
    const t0 = (await team.myTeam(parts[0], eventId))!;
    const mate = parts.find((x) => x.id !== parts[0].id && t0.members.some((m) => m.userId === x.id))!;
    const other = parts.find((x) => !t0.members.some((m) => m.userId === x.id))!;
    expect(await creative.getCreativeInputs(mate, eventId, parts[0].id)).toHaveLength(2);
    await expect(creative.getCreativeInputs(other, eventId, parts[0].id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(t0.members.filter((m) => m.category === "DESIGNER")).toHaveLength(1);
  });
  it("yeniden oluşturma gerekçe ister ve geçmişe yazılır", async () => {
    const g = await team.previewTeams(org, eventId);
    await expect(team.applyGeneration(org, g.id)).rejects.toMatchObject({ code: "VALIDATION" });
    await team.applyGeneration(org, g.id, "Dengesiz dağılım düzeltildi");
    expect((await team.generationHistory(org, eventId)).filter((x) => x.applied)).toHaveLength(2);
  });
});

describe("Game Jam", () => {
  let teamId: string, gameId: string, v1: string;
  it("tema açıklanmadan katılımcı okuyamaz (kabul testi 11)", async () => {
    await jam.setJamTheme(org, { eventId, theme: "Sınırlar", revealAt: new Date(Date.now() + H), submissionEnd: new Date(Date.now() + 3 * H) });
    expect((await jam.getJamInfo(parts[0], eventId)).theme).toBeNull();
    expect((await jam.getJamInfo(null, eventId)).theme).toBeNull();
    expect((await jam.getJamInfo(parts[0], eventId, new Date(Date.now() + 2 * H))).theme).toBe("Sınırlar");
  });
  it("Jam başlayınca takım oyun kaydeder, sürüm teslim eder", async () => {
    await db.jamTheme.update({ where: { eventId }, data: { revealAt: new Date(Date.now() - H) } });
    teamId = (await team.myTeam(parts[0], eventId))!.id;
    const g = await game.saveGame(parts[0], { teamId, title: "Sınır Ötesi", description: "Bir bulmaca oyunu.", genre: "Bulmaca", engine: "Godot", downloadUrl: "https://example.com/g.zip" });
    gameId = g.id;
    v1 = (await game.submitVersion(parts[0], { gameId })).id;
    expect((await game.submitVersion(parts[0], { gameId })).version).toBe(2);
    await game.finalizeVersion(parts[0], gameId, v1);
    await expect(jam.createTask(parts.find((x) => !x.roles.length) ?? org, { teamId, title: "x" })).rejects.toBeTruthy();
  });
  it("eş zamanlı teslimlerde sürüm numaraları çakışmaz ve atlamaz", async () => {
    const before = await db.gameVersion.count({ where: { gameId } });
    const r = await Promise.allSettled(Array.from({ length: 3 }, () => game.submitVersion(parts[0], { gameId })));
    const saved = r.filter((x) => x.status === "fulfilled").length;
    for (const x of r) if (x.status === "rejected") expect(x.reason).toMatchObject({ code: "CONFLICT" });
    expect(saved).toBeGreaterThan(0);
    const versions = (await db.gameVersion.findMany({ where: { gameId }, orderBy: { version: "asc" } })).map((v) => v.version);
    expect(versions).toEqual(Array.from({ length: before + saved }, (_, i) => i + 1));
  });
  it("ayrılan üye takım alanına erişemez (kabul testi 12)", async () => {
    const t = (await team.myTeam(parts[0], eventId))!;
    const leaver = t.members.find((m) => m.userId !== parts[0].id)!.userId;
    await jam.workspace(await P(leaver), teamId);
    await team.removeParticipant(org, { eventId, userId: leaver, reason: "Etkinlikten ayrıldı" });
    await expect(jam.workspace(await P(leaver), teamId)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("süre sonrası teslim engellenir (kabul testi 13)", async () => {
    await db.jamTheme.update({ where: { eventId }, data: { submissionEnd: new Date(Date.now() - 1000) } });
    await expect(game.submitVersion(parts[0], { gameId })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(game.finalizeVersion(parts[0], gameId, v1)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("jüri ve oylama", () => {
  let j1: Principal, j2: Principal, gameId: string;
  beforeAll(async () => {
    const [a, b] = await Promise.all([makeUser(), makeUser()]);
    users.push(a.id, b.id);
    await db.roleAssignment.createMany({ data: [{ userId: a.id, role: "JURY", eventId }, { userId: b.id, role: "JURY", eventId }] });
    j1 = await P(a.id); j2 = await P(b.id);
    gameId = (await db.game.findFirstOrThrow({ where: { eventId } })).id;
  });
  it("hatalı ağırlıklar reddedilir (kabul testi 15)", async () => {
    await expect(jury.setJuryCriteria(org, { eventId, criteria: [{ name: "Eğlence", weight: 60, minScore: 1, maxScore: 10 }, { name: "Tema", weight: 30, minScore: 1, maxScore: 10 }] })).rejects.toThrow();
    await jury.setJuryCriteria(org, { eventId, criteria: [{ name: "Eğlence", weight: 60, minScore: 1, maxScore: 10 }, { name: "Tema", weight: 40, minScore: 1, maxScore: 10 }] });
  });
  it("gönderilen değerlendirme kilitlenir; jüri yalnızca kendi kaydını görür (kabul testi 14)", async () => {
    const cs = await db.juryCriterion.findMany({ where: { eventId }, orderBy: { order: "asc" } });
    const scores = (a: number, b: number) => [{ criterionId: cs[0].id, score: a }, { criterionId: cs[1].id, score: b }];
    await jury.saveEvaluation(j1, { gameId, scores: scores(10, 10), feedback: "Harika", submit: true });
    await expect(jury.saveEvaluation(j1, { gameId, scores: scores(1, 1) })).rejects.toMatchObject({ code: "CONFLICT" });
    await jury.saveEvaluation(j2, { gameId, scores: scores(1, 1) }); // taslak
    expect((await jury.myEvaluation(j2, gameId))?.status).toBe("DRAFT");
    expect(Number((await jury.myEvaluation(j1, gameId))!.scores[0].score)).toBe(10);
    await expect(jury.saveEvaluation(j1, { gameId, scores: [{ criterionId: cs[0].id, score: 11 }] })).rejects.toMatchObject({ code: "VALIDATION" });
    const r = await jury.computeResults(eventId);
    expect(r[0]).toMatchObject({ evaluations: 1, score: 100 });
    expect((await jury.missingEvaluations(org, eventId)).map((m) => m.juryId)).toEqual([j2.id]);
  });
  it("sonuçlar açıklanmadan görünmez", async () => {
    await expect(jury.getResults(j1, eventId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(jury.getResults(org, eventId)).resolves.toMatchObject({ announced: false });
  });
  it("eş zamanlı oylar tutarlı kalır, kullanıcı başına tek oy (kabul testi 24)", async () => {
    await game.publishGame(org, gameId);
    const voters = await Promise.all([1, 2, 3].map(() => makeUser()));
    users.push(...voters.map((v) => v.id));
    const v = await P(voters[0].id);
    const r = await Promise.allSettled([1, 2, 3, 4, 5].map(() => jury.castVote(v, gameId, "10.0.0.1")));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    await Promise.all(voters.slice(1).map(async (x) => jury.castVote(await P(x.id), gameId, "10.0.0.2")));
    expect((await jury.voteCounts(eventId))[0].votes).toBe(3);
    await expect(jury.castVote(parts[0], gameId, "10.0.0.3")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
