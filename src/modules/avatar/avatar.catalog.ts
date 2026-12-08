/**
 * Piksel art avatar parça kataloğu. Parçaların çizimi kodda, kilit seviyeleri DB'de (CosmeticUnlock).
 * Bir parçanın anahtarı "kategori:seçenek" biçimindedir (örn. "hair:flame").
 */
export const CATEGORIES = ["hair", "eyes", "brows", "top", "bottom", "shoes", "accessory"] as const;
export type Category = (typeof CATEGORIES)[number];

export const OPTIONS = {
  hair: ["short", "spiky", "long", "curly", "bun", "ponytail", "buzz", "mohawk", "flame"],
  eyes: ["round", "narrow", "happy", "focused"],
  brows: ["flat", "arched", "thick", "none"],
  top: ["tshirt", "hoodie", "jacket", "sweater", "techsuit", "legend"],
  bottom: ["jeans", "cargo", "shorts", "skirt"],
  shoes: ["sneakers", "boots", "hightops", "hover"],
  accessory: ["none", "glasses", "headphones", "cap", "earring", "backpack", "visor", "crown"],
} as const satisfies Record<Category, readonly string[]>;

export const OPTION_LABELS: Record<string, string> = {
  short: "Kısa", spiky: "Dikenli", long: "Uzun", curly: "Kıvırcık", bun: "Topuz", ponytail: "At kuyruğu",
  buzz: "Kazıma", mohawk: "Mohikan", flame: "Alev",
  round: "Yuvarlak", narrow: "Keskin", happy: "Neşeli", focused: "Odaklı",
  flat: "Düz", arched: "Kavisli", thick: "Kalın",
  tshirt: "Tişört", hoodie: "Kapüşonlu", jacket: "Ceket", sweater: "Kazak", techsuit: "Tekno takım", legend: "Efsane zırh",
  jeans: "Kot", cargo: "Kargo", shorts: "Şort", skirt: "Etek",
  sneakers: "Spor ayakkabı", boots: "Bot", hightops: "Bilekli", hover: "Hover",
  none: "Yok", glasses: "Gözlük", headphones: "Kulaklık", cap: "Şapka", earring: "Küpe", backpack: "Sırt çantası",
  visor: "Vizör", crown: "Taç",
};

export const SKIN_TONES = ["#f6d7c3", "#e8b898", "#d39a73", "#b07650", "#8a5634", "#5e3a22"] as const;
export const SWATCHES = [
  "#1b1530", "#f2efe9", "#7c3aed", "#a78bfa", "#c4f542", "#22d3ee", "#f43f5e", "#f59e0b",
  "#10b981", "#3b82f6", "#6b4423", "#d4a373", "#e5e7eb", "#111827", "#ec4899", "#94a3b8",
] as const;

export type Build = "slim" | "broad";
export const BUILDS: Record<string, Build> = { adventurer: "broad", creator: "slim", techie: "slim", explorer: "broad", nova: "slim", rune: "broad" };

export interface AvatarConfig {
  base: string; skin: string;
  hair: string; hairColor: string; eyes: string; brows: string;
  top: string; topColor: string; bottom: string; bottomColor: string;
  shoes: string; accessory: string; accessoryColor: string;
}

/** Başlangıç karakterleri: her biri tam bir ön ayardır, sonra her parça değiştirilebilir. */
export const BASES: Record<string, { name: string; tagline: string; preset: AvatarConfig }> = {
  adventurer: { name: "Adventurer", tagline: "Haritası olmayan yere ilk giden.", preset: { base: "adventurer", skin: SKIN_TONES[2], hair: "spiky", hairColor: "#6b4423", eyes: "focused", brows: "thick", top: "jacket", topColor: "#3b82f6", bottom: "cargo", bottomColor: "#4b5563", shoes: "boots", accessory: "none", accessoryColor: "#f59e0b" } },
  creator: { name: "Creator", tagline: "Boş sayfayı bir dünyaya çevirir.", preset: { base: "creator", skin: SKIN_TONES[0], hair: "long", hairColor: "#a78bfa", eyes: "happy", brows: "arched", top: "hoodie", topColor: "#7c3aed", bottom: "jeans", bottomColor: "#1e3a8a", shoes: "sneakers", accessory: "headphones", accessoryColor: "#c4f542" } },
  techie: { name: "Techie", tagline: "Önce derler, sonra konuşur.", preset: { base: "techie", skin: SKIN_TONES[4], hair: "buzz", hairColor: "#111827", eyes: "narrow", brows: "flat", top: "sweater", topColor: "#111827", bottom: "jeans", bottomColor: "#374151", shoes: "sneakers", accessory: "glasses", accessoryColor: "#22d3ee" } },
  explorer: { name: "Explorer", tagline: "Her bug'ı bir macera sayar.", preset: { base: "explorer", skin: SKIN_TONES[1], hair: "curly", hairColor: "#f59e0b", eyes: "round", brows: "arched", top: "tshirt", topColor: "#f43f5e", bottom: "shorts", bottomColor: "#10b981", shoes: "sneakers", accessory: "cap", accessoryColor: "#22d3ee" } },
  nova: { name: "Nova", tagline: "Fikirleri ışık hızında prototipler.", preset: { base: "nova", skin: SKIN_TONES[3], hair: "ponytail", hairColor: "#5b21b6", eyes: "focused", brows: "flat", top: "jacket", topColor: "#ec4899", bottom: "skirt", bottomColor: "#334155", shoes: "boots", accessory: "earring", accessoryColor: "#f59e0b" } },
  rune: { name: "Rune", tagline: "Kodla büyü yapan sessiz usta.", preset: { base: "rune", skin: SKIN_TONES[5], hair: "bun", hairColor: "#f2efe9", eyes: "narrow", brows: "thick", top: "hoodie", topColor: "#10b981", bottom: "cargo", bottomColor: "#1f2937", shoes: "sneakers", accessory: "none", accessoryColor: "#a78bfa" } },
};

export const itemKey = (cat: Category, opt: string) => `${cat}:${opt}`;
