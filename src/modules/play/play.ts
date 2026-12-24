import { createHmac } from "node:crypto";
import { unzipSync } from "fflate";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { AppError } from "@/lib/errors";
import { storage } from "@/modules/files/storage";

/**
 * HTML5 oyun izolasyonu (kabul testi 23):
 * - Oyun dosyaları sunucuda ÇALIŞTIRILMAZ; yalnızca zip içinden statik olarak servis edilir.
 * - Yanıtlar `Content-Security-Policy: sandbox allow-scripts ...` ile opak kökende çalışır:
 *   uygulamanın çerezlerine, localStorage'ına ve oturumlu API'lerine erişemez.
 * - Erişim, kısa ömürlü HMAC imzalı bağlantıyla verilir (oturum çerezi gerekmez/gönderilmez).
 * - Üretimde GAME_ORIGIN ile tamamen ayrı bir alan adından servis edilmesi önerilir.
 */
const TTL_MS = 2 * 3600_000;

export function signPlayToken(versionId: string, now = Date.now()) {
  const exp = Math.floor((now + TTL_MS) / 1000).toString(36);
  const sig = createHmac("sha256", env.SESSION_SECRET).update(`${versionId}.${exp}`).digest("base64url").slice(0, 32);
  return `${versionId}.${exp}.${sig}`;
}

export function verifyPlayToken(token: string, now = Date.now()) {
  const [versionId, exp, sig] = token.split(".");
  if (!versionId || !exp || !sig) return null;
  const expected = createHmac("sha256", env.SESSION_SECRET).update(`${versionId}.${exp}`).digest("base64url").slice(0, 32);
  if (!safeEqual(sig, expected) || parseInt(exp, 36) * 1000 < now) return null;
  return versionId;
}

export const playUrl = (versionId: string) => `${process.env.GAME_ORIGIN ?? ""}/api/play/${signPlayToken(versionId)}/index.html`;

const MIME: Record<string, string> = {
  html: "text/html; charset=utf-8", js: "text/javascript", mjs: "text/javascript", css: "text/css", json: "application/json",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
  wasm: "application/wasm", mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", ttf: "font/ttf", woff: "font/woff", woff2: "font/woff2",
  data: "application/octet-stream", pck: "application/octet-stream", txt: "text/plain",
};

export function safeEntryPath(raw: string[]) {
  let p: string;
  try { p = raw.map(decodeURIComponent).join("/"); } catch { return null; }
  if (!p || p.includes("\0") || p.split("/").some((s) => s === ".." || s === "." || s === "") || p.startsWith("/")) return null;
  const ext = p.split(".").pop()?.toLowerCase() ?? "";
  return MIME[ext] ? { path: p, mime: MIME[ext] } : null;
}

const MAX_FILES = 3000;
const MAX_UNPACKED = 300 * 1024 * 1024;

/** Zip'i sınırlarla açar: dosya sayısı ve açılmış toplam boyut aşılırsa (zip bombası) reddeder. */
function unpack(data: Buffer, only?: (name: string) => boolean) {
  let count = 0, total = 0;
  const names: string[] = [];
  const files = unzipSync(new Uint8Array(data), {
    filter: (f) => {
      count++; total += f.originalSize;
      if (count > MAX_FILES || total > MAX_UNPACKED) throw new AppError("VALIDATION", "Oyun paketi açıldığında çok büyük.");
      if (!f.name.endsWith("/")) names.push(f.name);
      return !f.name.endsWith("/") && (!only || only(f.name));
    },
  });
  // Tek klasör içinde paketlenmiş zip'ler köke indirilir.
  const roots = new Set(names.map((k) => k.split("/")[0]));
  const prefix = roots.size === 1 && !names.includes("index.html") ? `${[...roots][0]}/` : "";
  return { files, names, prefix };
}

/** Teslim anında kontrol: paket açılabiliyor mu, kökünde (ya da tek klasöründe) index.html var mı? */
export function assertPlayableBuild(data: Buffer) {
  let r;
  try { r = unpack(data, () => false); } catch (e) { throw e instanceof AppError ? e : new AppError("VALIDATION", "Zip dosyası açılamadı."); }
  if (!r.names.includes(`${r.prefix}index.html`)) throw new AppError("VALIDATION", "Tarayıcıda oynatmak için zip'in kökünde index.html olmalı.");
}

const cache = new Map<string, { files: Record<string, Uint8Array>; at: number }>();

export async function loadBuild(versionId: string) {
  const hit = cache.get(versionId);
  if (hit) return hit.files;
  const v = await db.gameVersion.findUnique({ where: { id: versionId }, select: { isHtml5: true, buildFileId: true } });
  if (!v?.isHtml5 || !v.buildFileId) return null;
  const f = await db.fileObject.findUnique({ where: { id: v.buildFileId } });
  if (!f || f.mime !== "application/zip") return null;
  let unpacked;
  try { unpacked = unpack(await storage.get(f.storageKey)); } catch { return null; }
  const { files, prefix } = unpacked;
  const norm = Object.fromEntries(Object.entries(files).filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k.slice(prefix.length), v]));
  if (cache.size >= 5) cache.delete(cache.keys().next().value!);
  cache.set(versionId, { files: norm, at: Date.now() });
  return norm;
}

export const SANDBOX_HEADERS = {
  "Content-Security-Policy": "sandbox allow-scripts allow-pointer-lock; default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:; connect-src 'self' blob: data:; frame-ancestors 'self'",
  "X-Content-Type-Options": "nosniff",
  // Sandbox opak kökendir: oyunun kendi betik, görsel ve wasm istekleri tarayıcıya "çapraz köken" görünür.
  "Cross-Origin-Resource-Policy": "cross-origin",
  "Access-Control-Allow-Origin": "*",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "private, max-age=600",
};
