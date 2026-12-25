/** Demo için üretilen sentetik dosyalar: örnek transkript PDF'i ve tarayıcıda oynanan küçük bir HTML5 oyun. */
import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { loadFonts } from "../src/lib/pdf";

export async function demoTranscript() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const f = await doc.embedFont((await loadFonts())[0], { subset: true });
  const page = doc.addPage([595, 842]);
  ["ÖRNEK TRANSKRİPT (SENTETİK VERİ)", "Bu belge demo amaçlıdır; gerçek bir öğrenciye ait değildir.", "", "BIL101  Programlamaya Giriş      AA", "BIL203  Veri Yapıları            BA", "GRF110  Temel Tasarım            BB", "", "Genel not ortalaması: 3,20"]
    .forEach((t, i) => page.drawText(t, { x: 60, y: 760 - i * 24, size: i ? 11 : 16, font: f }));
  return Buffer.from(await doc.save());
}

const HTML = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>__TITLE__</title><link rel="stylesheet" href="style.css"></head>
<body><canvas id="c" width="640" height="360" tabindex="0" aria-label="Oyun alanı"></canvas><script src="game.js"></script></body></html>`;
const CSS = "html,body{margin:0;height:100%;background:#0a0714}canvas{width:100%;height:100%;object-fit:contain;display:block;outline:0;touch-action:none}";
/** Yankı toplama oyunu: oklar/A-D, fare veya dokunmayla hareket; 30 saniyede en çok yankıyı topla, dikenlerden kaç. */
const JS = `
const c = document.getElementById("c"), g = c.getContext("2d");
const COLOR = "__COLOR__", TITLE = "__TITLE__";
let state = "ready", x = 320, score = 0, left = 30, items = [], keys = {}, target = null, last = 0, spawn = 0, flash = 0;
function start() { state = "play"; score = 0; left = 30; items = []; x = 320; target = null; }
addEventListener("keydown", e => { keys[e.key] = true; if (state !== "play" && (e.key === " " || e.key === "Enter")) start(); if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault(); });
addEventListener("keyup", e => { keys[e.key] = false; });
const px = e => { const r = c.getBoundingClientRect(), k = Math.min(r.width / 640, r.height / 360); return (e.clientX - r.left - (r.width - 640 * k) / 2) / k; };
c.addEventListener("pointerdown", e => { c.focus(); if (state !== "play") start(); target = px(e); });
c.addEventListener("pointermove", e => { if (state === "play") target = px(e); });
function text(t, y, s, col) { g.fillStyle = col || "#f4f1ff"; g.font = "bold " + s + "px monospace"; g.textAlign = "center"; g.fillText(t, 320, y); }
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  g.fillStyle = "#0a0714"; g.fillRect(0, 0, 640, 360);
  g.strokeStyle = "#241a45"; for (let i = 0; i < 640; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 360); g.stroke(); }
  if (state === "play") {
    left -= dt; spawn -= dt; flash -= dt;
    if (keys.ArrowLeft || keys.a) { x -= 380 * dt; target = null; }
    if (keys.ArrowRight || keys.d) { x += 380 * dt; target = null; }
    if (target !== null) x += Math.max(-520 * dt, Math.min(520 * dt, target - x));
    x = Math.max(24, Math.min(616, x));
    if (spawn <= 0) { spawn = 0.42; items.push({ x: 20 + Math.random() * 600, y: -10, v: 120 + Math.random() * 120 + (30 - left) * 4, bad: Math.random() < 0.28 }); }
    items = items.filter(i => {
      i.y += i.v * dt;
      if (i.y > 306 && i.y < 340 && Math.abs(i.x - x) < 34) { if (i.bad) { score = Math.max(0, score - 3); flash = 0.2; } else score++; return false; }
      return i.y < 380;
    });
    if (left <= 0) state = "over";
  }
  for (const i of items) {
    if (i.bad) { g.fillStyle = "#f43f5e"; g.fillRect(i.x - 8, i.y - 8, 16, 16); }
    else { g.strokeStyle = COLOR; g.lineWidth = 3; for (const r of [5, 10]) { g.beginPath(); g.arc(i.x, i.y, r, 0, 7); g.stroke(); } }
  }
  g.fillStyle = flash > 0 ? "#f43f5e" : "#c4f542"; g.fillRect(x - 24, 318, 48, 14); g.fillRect(x - 8, 306, 16, 12);
  g.font = "bold 18px monospace"; g.textAlign = "left"; g.fillStyle = "#f4f1ff"; g.fillText("Yankı: " + score, 14, 26); g.textAlign = "right"; g.fillText(Math.ceil(Math.max(0, left)) + " sn", 626, 26);
  if (state === "ready") { text(TITLE, 140, 38, COLOR); text("Halkaları topla, kırmızılardan kaç", 180, 16); text("Başlamak için tıkla veya boşluğa bas", 214, 16, "#c4f542"); }
  if (state === "over") { text("Süre doldu!", 140, 38, COLOR); text("Skorun: " + score, 180, 22); text("Tekrar için tıkla veya boşluğa bas", 214, 16, "#c4f542"); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`;

export function demoGameZip(title: string, color: string) {
  const fill = (s: string) => strToU8(s.replaceAll("__TITLE__", title).replaceAll("__COLOR__", color));
  return Buffer.from(zipSync({ "index.html": fill(HTML), "style.css": fill(CSS), "game.js": fill(JS) }));
}
