import { describe, expect, it } from "vitest";
import { buildTeams, type Person } from "@/modules/team/team-builder";

const ppl = (p: number, d: number): Person[] => [
  ...Array.from({ length: p }, (_, i) => ({ userId: `p${i}`, category: "PROGRAMMER" as const })),
  ...Array.from({ length: d }, (_, i) => ({ userId: `d${i}`, category: "DESIGNER" as const })),
];

describe("buildTeams", () => {
  it("PDF örneği: 16+8 kişi, 8 takım, her takımda 2 programcı + 1 tasarımcı", () => {
    const r = buildTeams(ppl(16, 8), { count: 8, programmersPerTeam: 2, designersPerTeam: 1 }, "s");
    expect(r.ok).toBe(true);
    if (r.ok) for (const t of r.teams) expect([t.filter((x) => x.category === "PROGRAMMER").length, t.filter((x) => x.category === "DESIGNER").length]).toEqual([2, 1]);
  });
  it("yetersiz tasarımcıda takım üretmez (kabul testi 10)", () => {
    expect(buildTeams(ppl(16, 7), { count: 8, programmersPerTeam: 2, designersPerTeam: 1 }, "s")).toMatchObject({ ok: false });
  });
  it("aynı tohum aynı sonucu, farklı tohum farklı sonucu verir; herkes tam bir kez atanır", () => {
    const rules = { count: 4, programmersPerTeam: 2, designersPerTeam: 1 };
    const a = buildTeams(ppl(9, 5), rules, "x"), b = buildTeams(ppl(9, 5), rules, "x"), c = buildTeams(ppl(9, 5), rules, "y");
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    if (a.ok) expect(a.teams.flat().map((x) => x.userId).sort()).toHaveLength(14);
  });
});
