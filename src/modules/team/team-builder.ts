/**
 * Saf, tohumlu (tekrarlanabilir) takım dağıtımı.
 * 1) Rol: kurallardaki yazılımcı/tasarımcı sayısı sağlanır; "ikisi de olur" diyenler eksik role kaydırılır.
 * 2) Seviye: takımların seviye toplamları birbirine yakın tutulur.
 * 3) Uyum: katılımcının seçtiği çalışma tarzı karakterleri birbirini tamamlayacak şekilde yerel aramayla eşleştirilir.
 * Kural sağlanamıyorsa hata döner; tutarsız takım üretmez. Son kararı organizatör verir (ön izleme → uygula).
 */
import { ARCHETYPES, SKILL_LEVELS, type ArchetypeKey, type SkillLevelKey } from "./archetypes";

export interface Rules { count: number; programmersPerTeam: number; designersPerTeam: number }
export interface Person {
  userId: string;
  category: "PROGRAMMER" | "DESIGNER";
  name?: string;
  flexible?: boolean;
  level?: SkillLevelKey | null;
  primary?: ArchetypeKey | null;
  secondary?: ArchetypeKey | null;
}
export interface TeamInsight { score: number; reasons: string[] }

// Uyum puanı ağırlıkları (algoritma parametresi; etkinlik kuralı değildir).
const W = { leadOrGlue: 3, ideas: 2, build: 2, diversity: 1.5, extraLeader: 3, allBeginners: 3, levelSpread: 1.5 };
const MAX_FIT = W.leadOrGlue + W.ideas + W.build + W.diversity * 3;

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

const lv = (p: Person) => (p.level ? SKILL_LEVELS[p.level].value : 2);
const trait = (k?: ArchetypeKey | null) => (k ? ARCHETYPES[k].trait : null);

/** Takımda bir özelliğin ağırlığı: asıl karakterde 1, ikinci yönde 0.5. */
function has(team: Person[], t: string) {
  if (team.some((m) => trait(m.primary) === t)) return 1;
  return team.some((m) => trait(m.secondary) === t) ? 0.5 : 0;
}

export function teamFit(team: Person[]) {
  let s = W.leadOrGlue * Math.max(has(team, "lead"), has(team, "glue")) + W.ideas * has(team, "ideas") + W.build * has(team, "build");
  s += W.diversity * new Set(team.map((m) => m.primary).filter(Boolean)).size;
  s -= W.extraLeader * Math.max(0, team.filter((m) => m.primary === "adventurer").length - 1);
  if (team.length && team.every((m) => m.level === "BEGINNER")) s -= W.allBeginners;
  return s;
}

function objective(teams: Person[][]) {
  const sums = teams.map((t) => t.reduce((a, m) => a + lv(m), 0));
  const mean = sums.reduce((a, b) => a + b, 0) / sums.length;
  const variance = sums.reduce((a, b) => a + (b - mean) ** 2, 0) / sums.length;
  return teams.reduce((a, t) => a + teamFit(t), 0) - W.levelSpread * variance;
}

const who = (m: Person) => `${m.name ?? "Bir üye"} (${m.primary ? ARCHETYPES[m.primary].title : "?"})`;

/** Kural tabanlı "neden uyumlu" açıklaması. */
export function explainTeam(team: Person[]): TeamInsight {
  const reasons: string[] = [];
  const lead = team.find((m) => m.primary === "adventurer");
  const glue = team.find((m) => m.primary === "rune");
  if (lead && glue) reasons.push(`${who(lead)} yön veriyor, ${who(glue)} ekibi bir arada tutuyor.`);
  else if (lead) reasons.push(`${who(lead)} ekibe yön veriyor.`);
  else if (glue) reasons.push(`${who(glue)} iletişimi ve uyumu sağlıyor.`);
  else if (has(team, "lead") || has(team, "glue")) reasons.push("Liderlik ikinci yön olarak mevcut; ilk günlerde rol paylaşımı netleşmeli.");
  else reasons.push("Belirgin bir lider ya da uzlaştırıcı yok; organizatör ilk gün takip etmeli.");
  const idea = team.find((m) => trait(m.primary) === "ideas");
  const build = team.find((m) => trait(m.primary) === "build");
  if (idea && build) reasons.push(`Fikir ve uygulama dengesi: ${who(idea)} fikir üretiyor, ${who(build)} hayata geçiriyor.`);
  else if (!idea && has(team, "ideas") === 0) reasons.push("Fikir üreten profil az; konsept aşamasına destek gerekebilir.");
  else if (!build && has(team, "build") === 0) reasons.push("Uygulamaya dönük profil az; zaman yönetimine dikkat.");
  const leaders = team.filter((m) => m.primary === "adventurer").length;
  if (leaders > 1) reasons.push(`Dikkat: ${leaders} Öncü aynı takımda, karar alma çatışabilir.`);
  const levels = team.map((m) => (m.level ? SKILL_LEVELS[m.level].label : "Belirtilmemiş"));
  reasons.push(`Seviye karışımı: ${levels.join(" + ")}.`);
  const score = Math.max(0, Math.min(100, Math.round((teamFit(team) / MAX_FIT) * 100)));
  return { score, reasons };
}

export function buildTeams(people: Person[], rules: Rules, seed: string):
  { ok: true; teams: Person[][]; insights: TeamInsight[] } | { ok: false; error: string } {
  if (rules.count < 1) return { ok: false, error: "Takım sayısı en az 1 olmalı." };
  const r = rng(seed);
  let prog = shuffle(people.filter((p) => p.category === "PROGRAMMER"), r);
  let des = shuffle(people.filter((p) => p.category === "DESIGNER"), r);
  const needP = rules.count * rules.programmersPerTeam, needD = rules.count * rules.designersPerTeam;
  // "İkisi de olur" diyenler eksik role kaydırılır (fazlası olan taraftan).
  while (des.length < needD && prog.length > needP) {
    const i = prog.findIndex((p) => p.flexible);
    if (i < 0) break;
    des = [...des, { ...prog[i], category: "DESIGNER" }];
    prog = prog.filter((_, j) => j !== i);
  }
  while (prog.length < needP && des.length > needD) {
    const i = des.findIndex((p) => p.flexible);
    if (i < 0) break;
    prog = [...prog, { ...des[i], category: "PROGRAMMER" }];
    des = des.filter((_, j) => j !== i);
  }
  if (prog.length < needP) return { ok: false, error: `Yetersiz programcı: ${prog.length}/${needP}` };
  if (des.length < needD) return { ok: false, error: `Yetersiz tasarımcı: ${des.length}/${needD}` };

  // Başlangıç: seviyeye göre yılan sırası (takım toplamları dengeli başlar). Fazlalar sırayla dağıtılır.
  const teams: Person[][] = Array.from({ length: rules.count }, () => []);
  const snake = (i: number) => { const lap = Math.floor(i / rules.count), k = i % rules.count; return lap % 2 ? rules.count - 1 - k : k; };
  [...prog].sort((a, b) => lv(b) - lv(a)).forEach((p, i) => teams[snake(i)].push(p));
  [...des].sort((a, b) => lv(b) - lv(a)).forEach((p, i) => teams[rules.count - 1 - snake(i)].push(p));

  // Yerel arama: aynı roldeki iki üyeyi takımlar arasında takas et, toplam puan artıyorsa tut.
  if (rules.count > 1) {
    let best = objective(teams);
    const iterations = 300 * people.length;
    for (let it = 0; it < iterations; it++) {
      const a = Math.floor(r() * rules.count), b = Math.floor(r() * rules.count);
      if (a === b) continue;
      const cat = r() < 0.5 ? "PROGRAMMER" : "DESIGNER";
      const ia = teams[a].map((m, i) => (m.category === cat ? i : -1)).filter((i) => i >= 0);
      const ib = teams[b].map((m, i) => (m.category === cat ? i : -1)).filter((i) => i >= 0);
      if (!ia.length || !ib.length) continue;
      const x = ia[Math.floor(r() * ia.length)], y = ib[Math.floor(r() * ib.length)];
      [teams[a][x], teams[b][y]] = [teams[b][y], teams[a][x]];
      const score = objective(teams);
      if (score > best + 1e-9) best = score;
      else [teams[a][x], teams[b][y]] = [teams[b][y], teams[a][x]];
    }
  }
  return { ok: true, teams, insights: teams.map(explainTeam) };
}
