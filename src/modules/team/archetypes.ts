/**
 * Takım uyumu için çalışma tarzı karakterleri. Anahtarlar karakter stüdyosundaki temel karakterlerle aynıdır
 * (avatar.catalog BASES), böylece formda aynı piksel karakterler gösterilir.
 * Bu bir kişilik testi değildir; yalnızca takım dengesine yardımcı olan, katılımcının kendi seçtiği bir tercihtir.
 */
export const ARCHETYPES = {
  adventurer: { title: "Öncü", blurb: "Yön verir, karar alır, ekibi harekete geçirir.", trait: "lead" },
  creator: { title: "Hayalperest", blurb: "Fikir ve hikâye üretir, dünyayı hayal eder.", trait: "ideas" },
  techie: { title: "Çözücü", blurb: "Zor problemi sessizce çözer, sistemi sağlam kurar.", trait: "build" },
  explorer: { title: "Kaşif", blurb: "Dener, araştırır, yeni yollar bulur.", trait: "ideas" },
  nova: { title: "Hızlı Deneyen", blurb: "Fikri hemen oynanabilir bir prototipe döker.", trait: "build" },
  rune: { title: "Uzlaştırıcı", blurb: "Ekibi bir arada tutar, iletişimi kurar.", trait: "glue" },
} as const;

export type ArchetypeKey = keyof typeof ARCHETYPES;
export const ARCHETYPE_KEYS = Object.keys(ARCHETYPES) as [ArchetypeKey, ...ArchetypeKey[]];

export const SKILL_LEVELS = {
  BEGINNER: { label: "Başlangıç", value: 1 },
  INTERMEDIATE: { label: "Orta", value: 2 },
  ADVANCED: { label: "İleri", value: 3 },
} as const;
export type SkillLevelKey = keyof typeof SKILL_LEVELS;
