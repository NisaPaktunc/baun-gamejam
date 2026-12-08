import { BUILDS, type AvatarConfig } from "./avatar.catalog";

/** 32x48 piksel ızgarada çizilen dikdörtgenler: [x, y, w, h, renk]. Saf fonksiyon, sunucu ve istemcide çalışır. */
export type Px = [number, number, number, number, string];
export type View = "front" | "back";
export const GRID = { w: 32, h: 48 } as const;

/** Hex rengi açar (amt > 0) veya koyulaştırır (amt < 0). */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

const INK = "#140f24";
const WHITE = "#f8f7ff";
const GOLD = "#f5c542";
const LIME = "#c4f542";

export function renderAvatar(c: AvatarConfig, view: View = "front"): Px[] {
  const out: Px[] = [];
  const r = (x: number, y: number, w: number, h: number, f: string) => out.push([x, y, w, h, f]);
  /** Gölgeli kutu: sağ kenar ve alt kenar koyu, sol üst hafif açık. */
  const box = (x: number, y: number, w: number, h: number, f: string) => {
    r(x, y, w, h, f);
    r(x + w - 1, y, 1, h, shade(f, -0.22));
    if (w > 2) r(x, y, 1, h, shade(f, 0.12));
  };
  const front = view === "front";
  const broad = BUILDS[c.base] === "broad";
  const tx = broad ? 8 : 9, tw = broad ? 16 : 14; // gövde
  const la = tx - 3, ra = tx + tw; // kollar
  const skinD = shade(c.skin, -0.18);
  const hair = c.hairColor, hairD = shade(hair, -0.3);
  const top = c.topColor, bot = c.bottomColor, acc = c.accessoryColor;

  // --- arka katman: pelerin, uzun saç, at kuyruğu, sırt çantası (önden kayışlar sonra)
  if (c.top === "legend") box(tx - 1, 20, tw + 2, 22, shade(top, -0.45));
  if (c.hair === "long") { r(8, 8, 3, 15, hairD); r(21, 8, 3, 15, hairD); }

  // --- bacaklar / alt giyim
  const legY = 32;
  const legSkin = c.bottom === "shorts" || c.bottom === "skirt";
  if (legSkin) { box(tx + 2, 36, 5, 6, c.skin); box(tx + tw - 7, 36, 5, 6, c.skin); }
  if (c.bottom === "skirt") {
    box(tx, legY, tw, 3, bot); box(tx - 1, legY + 3, tw + 2, 2, bot);
  } else {
    const legH = c.bottom === "shorts" ? 5 : 10;
    const extra = c.bottom === "cargo" ? 1 : 0;
    box(tx + 1, legY, tw - 2, 3, bot);
    box(tx + 1 - extra, legY + 3, 6 + extra, legH - 3, bot);
    box(tx + tw - 7, legY + 3, 6 + extra, legH - 3, bot);
    if (c.bottom === "cargo") { r(tx, 36, 2, 3, shade(bot, -0.3)); r(tx + tw - 1, 36, 2, 3, shade(bot, -0.3)); }
    if (c.bottom === "jeans") { if (front) r(tx + 2, 33, 1, 1, GOLD); r(tx + 2, 38, 5, 1, shade(bot, 0.15)); r(tx + tw - 7, 38, 5, 1, shade(bot, 0.15)); }
  }

  // --- ayakkabılar
  const shoeL = tx + 1, shoeR = tx + tw - 8;
  const shoe = (base: string, sole: string, tall: number) => {
    box(shoeL, 42 - tall, 7, 3 + tall, base); box(shoeR, 42 - tall, 7, 3 + tall, base);
    r(shoeL, 44, 7, 1, sole); r(shoeR, 44, 7, 1, sole);
  };
  if (c.shoes === "sneakers") { shoe(WHITE, shade(top, -0.2), 0); r(shoeL + 2, 42, 3, 1, top); r(shoeR + 2, 42, 3, 1, top); }
  if (c.shoes === "boots") shoe("#5b3a22", INK, 1);
  if (c.shoes === "hightops") { shoe(acc, WHITE, 2); r(shoeL + 1, 41, 5, 1, WHITE); r(shoeR + 1, 41, 5, 1, WHITE); }
  if (c.shoes === "hover") { shoe("#1e1b2e", LIME, 0); r(shoeL - 1, 46, 9, 1, shade(LIME, -0.4)); r(shoeR - 1, 46, 9, 1, shade(LIME, -0.4)); r(shoeL + 1, 45, 5, 1, LIME); r(shoeR + 1, 45, 5, 1, LIME); }

  // --- kollar ve eller
  const sleeveLen = c.top === "tshirt" ? 5 : 11;
  box(la, 20, 3, 12, c.skin); box(ra, 20, 3, 12, c.skin);
  box(la, 20, 3, sleeveLen, top); box(ra, 20, 3, sleeveLen, top);
  r(la, 31, 3, 1, skinD); r(ra, 31, 3, 1, skinD);

  // --- gövde
  box(tx, 20, tw, 12, top);
  const mid = tx + Math.floor(tw / 2);
  if (front) {
    if (c.top === "tshirt") { r(mid - 2, 20, 4, 1, c.skin); r(mid - 3, 24, 6, 3, shade(top, 0.25)); r(mid - 1, 25, 2, 1, WHITE); }
    if (c.top === "hoodie") { r(tx + 2, 19, tw - 4, 2, shade(top, -0.25)); r(mid - 3, 27, 6, 3, shade(top, -0.15)); r(mid - 2, 21, 1, 4, WHITE); r(mid + 1, 21, 1, 4, WHITE); }
    if (c.top === "jacket") { r(mid - 1, 20, 2, 12, WHITE); r(mid - 3, 20, 2, 3, shade(top, 0.25)); r(mid + 1, 20, 2, 3, shade(top, 0.25)); r(tx + 2, 28, 3, 1, shade(top, -0.3)); }
    if (c.top === "sweater") { r(tx, 25, tw, 2, shade(top, 0.35)); r(la, 25, 3, 2, shade(top, 0.35)); r(ra, 25, 3, 2, shade(top, 0.35)); r(mid - 2, 20, 4, 1, shade(top, -0.3)); }
    if (c.top === "techsuit") { r(mid, 20, 1, 12, LIME); r(tx + 2, 24, tw - 4, 1, LIME); r(la + 1, 22, 1, 8, LIME); r(ra + 1, 22, 1, 8, LIME); r(mid - 1, 26, 3, 2, shade(LIME, 0.4)); }
    if (c.top === "legend") { box(la - 1, 19, 5, 3, GOLD); box(ra - 1, 19, 5, 3, GOLD); r(tx, 31, tw, 1, GOLD); r(mid - 2, 23, 4, 4, GOLD); r(mid - 1, 24, 2, 2, LIME); }
  } else {
    if (c.top === "hoodie") box(tx + 2, 19, tw - 4, 4, shade(top, -0.15));
    if (c.top === "techsuit") r(mid, 20, 1, 12, LIME);
    if (c.top === "legend") { box(la - 1, 19, 5, 3, GOLD); box(ra - 1, 19, 5, 3, GOLD); }
  }
  if (c.accessory === "backpack") {
    if (front) { r(tx + 2, 20, 1, 10, shade(acc, -0.2)); r(tx + tw - 3, 20, 1, 10, shade(acc, -0.2)); }
    else { box(tx + 2, 21, tw - 4, 10, acc); r(tx + 4, 25, tw - 8, 3, shade(acc, -0.25)); r(mid - 1, 26, 2, 1, GOLD); }
  }

  // --- boyun ve kafa
  box(14, 18, 4, 2, skinD);
  box(10, 6, 12, 12, c.skin);
  r(10, 17, 12, 1, skinD);
  if (front) { r(9, 11, 1, 3, c.skin); r(22, 11, 1, 3, skinD); } // kulaklar

  // --- yüz
  if (front) {
    const eye = (x: number) => {
      if (c.eyes === "round") { r(x, 11, 2, 2, INK); r(x, 11, 1, 1, WHITE); }
      if (c.eyes === "narrow") r(x, 12, 2, 1, INK);
      if (c.eyes === "happy") { r(x, 12, 1, 1, INK); r(x + 1, 11, 1, 1, INK); r(x + 2, 12, 1, 1, INK); }
      if (c.eyes === "focused") { r(x, 11, 2, 2, INK); r(x + 1, 11, 1, 1, LIME); }
    };
    eye(12); eye(c.eyes === "happy" ? 17 : 18);
    const browC = shade(hair, -0.35);
    if (c.brows === "flat") { r(12, 9, 3, 1, browC); r(17, 9, 3, 1, browC); }
    if (c.brows === "arched") { r(12, 10, 1, 1, browC); r(13, 9, 2, 1, browC); r(17, 9, 2, 1, browC); r(19, 10, 1, 1, browC); }
    if (c.brows === "thick") { r(12, 9, 3, 2, browC); r(17, 9, 3, 2, browC); }
    r(15, 15, 2, 1, shade(c.skin, -0.35)); // ağız
    r(11, 14, 2, 1, shade("#f43f5e", 0.5)); r(19, 14, 2, 1, shade("#f43f5e", 0.5)); // yanak
  }

  // --- saç
  const cap = () => { box(9, 4, 14, 4, hair); r(9, 8, 2, 4, hair); r(21, 8, 2, 4, hairD); };
  const backHair = () => { if (!front) box(9, 4, 14, 13, hair); };
  switch (c.hair) {
    case "short": cap(); backHair(); if (front) r(11, 8, 5, 1, hair); break;
    case "spiky": cap(); backHair(); for (const x of [9, 12, 15, 18, 21]) r(x, 2, 2, 2, hair); if (front) r(11, 8, 3, 1, hair); break;
    case "long": cap(); backHair(); if (!front) box(8, 8, 16, 15, hair); if (front) { r(8, 8, 3, 15, hair); r(21, 8, 3, 15, hairD); } break;
    case "curly": cap(); backHair(); for (let x = 8; x < 24; x += 2) r(x, 3, 2, 1, hair); r(8, 6, 1, 8, hair); r(23, 6, 1, 8, hairD); if (front) for (let x = 11; x < 21; x += 3) r(x, 8, 2, 1, hair); break;
    case "bun": cap(); backHair(); box(13, 0, 6, 4, hair); r(14, 1, 2, 1, shade(hair, 0.25)); break;
    case "ponytail": cap(); backHair(); box(front ? 22 : 14, front ? 9 : 16, 3, 11, hairD); r(front ? 22 : 14, 9, 3, 1, acc); break;
    case "buzz": box(10, 5, 12, 2, shade(hair, 0.1)); if (!front) box(10, 5, 12, 10, shade(hair, 0.1)); break;
    case "mohawk": box(14, 0, 4, 7, hair); r(10, 6, 4, 1, hairD); r(18, 6, 4, 1, hairD); if (!front) box(14, 0, 4, 15, hair); break;
    case "flame": cap(); backHair(); for (const [x, h] of [[9, 2], [12, 3], [15, 4], [18, 3], [21, 2]] as const) { r(x, 4 - h, 2, h, hair); r(x, 4 - h, 2, 1, LIME); } break;
  }

  // --- aksesuar
  switch (c.accessory) {
    case "glasses": if (front) { r(11, 10, 4, 4, acc); r(12, 11, 2, 2, shade(acc, 0.7)); r(17, 10, 4, 4, acc); r(18, 11, 2, 2, shade(acc, 0.7)); r(15, 11, 2, 1, acc); } break;
    case "headphones": r(9, 3, 14, 1, INK); r(8, 4, 1, 4, INK); r(23, 4, 1, 4, INK); box(7, 8, 3, 6, acc); box(22, 8, 3, 6, acc); break;
    case "cap": box(9, 3, 14, 4, acc); if (front) box(9, 7, 16, 1, shade(acc, -0.3)); else box(13, 7, 6, 1, shade(acc, -0.3)); r(15, 3, 2, 1, WHITE); break;
    case "earring": r(9, 14, 1, 2, acc); break;
    case "visor": if (front) { box(9, 10, 14, 3, acc); r(11, 10, 5, 1, shade(acc, 0.6)); } else r(9, 10, 14, 2, INK); break;
    case "crown": box(11, 1, 10, 3, GOLD); for (const x of [11, 15, 19]) r(x, 0, 2, 1, GOLD); r(15, 2, 2, 1, "#f43f5e"); break;
  }
  return out;
}
