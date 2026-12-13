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

describe("uyumlu takım önerisi", () => {
  const rules = { count: 2, programmersPerTeam: 2, designersPerTeam: 1 };
  it("'ikisi de olur' diyen yazılımcı eksik tasarımcı yerine geçer", () => {
    const people: Person[] = [...ppl(5, 1).map((p) => p), { userId: "p9", category: "PROGRAMMER", flexible: true }];
    const r = buildTeams(people.filter((p) => p.userId !== "p0"), rules, "s");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.teams.flat().find((m) => m.userId === "p9")?.category).toBe("DESIGNER");
      for (const t of r.teams) expect(t.filter((x) => x.category === "DESIGNER")).toHaveLength(1);
    }
  });

  it("iki Öncü ayrı takımlara, seviyeler dengeli dağıtılır; her takıma açıklama üretilir", () => {
    const people: Person[] = [
      { userId: "a", category: "PROGRAMMER", primary: "adventurer", level: "ADVANCED", name: "A" },
      { userId: "b", category: "PROGRAMMER", primary: "adventurer", level: "ADVANCED", name: "B" },
      { userId: "c", category: "PROGRAMMER", primary: "techie", level: "BEGINNER", name: "C" },
      { userId: "d", category: "PROGRAMMER", primary: "nova", level: "BEGINNER", name: "D" },
      { userId: "e", category: "DESIGNER", primary: "creator", level: "INTERMEDIATE", name: "E" },
      { userId: "f", category: "DESIGNER", primary: "explorer", level: "INTERMEDIATE", name: "F" },
    ];
    for (const seed of ["x", "y", "z"]) {
      const r = buildTeams(people, rules, seed);
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      for (const t of r.teams) {
        expect(t.filter((m) => m.primary === "adventurer")).toHaveLength(1);
        expect(t.reduce((s, m) => s + ({ BEGINNER: 1, INTERMEDIATE: 2, ADVANCED: 3 }[m.level!]), 0)).toBe(6);
      }
      expect(r.insights).toHaveLength(2);
      expect(r.insights[0].reasons.join(" ")).toMatch(/Öncü/);
      expect(r.insights[0].score).toBeGreaterThan(0);
    }
  });
});
