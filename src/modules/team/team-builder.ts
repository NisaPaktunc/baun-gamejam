/** Saf, tohumlu (tekrarlanabilir) dengeli takım dağıtımı. Kural sağlanamıyorsa hata döner; tutarsız takım üretmez. */
export interface Rules { count: number; programmersPerTeam: number; designersPerTeam: number }
export interface Person { userId: string; category: "PROGRAMMER" | "DESIGNER" }

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 2 ** 32;
}

function shuffle<T>(xs: T[], r: () => number) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildTeams(people: Person[], rules: Rules, seed: string): { ok: true; teams: Person[][] } | { ok: false; error: string } {
  const prog = people.filter((p) => p.category === "PROGRAMMER");
  const des = people.filter((p) => p.category === "DESIGNER");
  if (rules.count < 1) return { ok: false, error: "Takım sayısı en az 1 olmalı." };
  if (prog.length < rules.count * rules.programmersPerTeam) return { ok: false, error: `Yetersiz programcı: ${prog.length}/${rules.count * rules.programmersPerTeam}` };
  if (des.length < rules.count * rules.designersPerTeam) return { ok: false, error: `Yetersiz tasarımcı: ${des.length}/${rules.count * rules.designersPerTeam}` };
  const r = rng(seed);
  const teams: Person[][] = Array.from({ length: rules.count }, () => []);
  // Fazlalar sırayla dağıtılır; böylece takım büyüklükleri en fazla 1 farklı olur.
  shuffle(prog, r).forEach((p, i) => teams[i % rules.count].push(p));
  shuffle(des, r).forEach((p, i) => teams[(rules.count - 1 - (i % rules.count))].push(p));
  return { ok: true, teams };
}
