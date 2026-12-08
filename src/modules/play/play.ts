import { createHmac } from "node:crypto";
import { unzipSync } from "fflate";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { storage } from "@/modules/files/storage";

/**
 * HTML5 oyun izolasyonu (kabul testi 22):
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
  const p = raw.map(decodeURIComponent).join("/");
  if (!p || p.includes("\0") || p.split("/").some((s) => s === ".." || s === "." || s === "") || p.startsWith("/")) return null;
  const ext = p.split(".").pop()?.toLowerCase() ?? "";
  return MIME[ext] ? { path: p, mime: MIME[ext] } : null;
}

const cache = new Map<string, { files: Record<string, Uint8Array>; at: number }>();

export async function loadBuild(versionId: string) {
  const hit = cache.get(versionId);
  if (hit) return hit.files;
  const v = await db.gameVersion.findUnique({ where: { id: versionId }, select: { isHtml5: true, buildFileId: true } });
  if (!v?.isHtml5 || !v.buildFileId) return null;
  const f = await db.fileObject.findUnique({ where: { id: v.buildFileId } });
  if (!f || f.mime !== "application/zip") return null;
  const files = unzipSync(new Uint8Array(await storage.get(f.storageKey)));
  // Tek klasör içinde paketlenmiş zip'leri köke indir.
  const roots = new Set(Object.keys(files).map((k) => k.split("/")[0]));
  const prefix = roots.size === 1 && !files["index.html"] ? `${[...roots][0]}/` : "";
  const norm = Object.fromEntries(Object.entries(files).filter(([k]) => k.startsWith(prefix) && !k.endsWith("/")).map(([k, v]) => [k.slice(prefix.length), v]));
  if (cache.size > 20) cache.delete(cache.keys().next().value!);
  cache.set(versionId, { files: norm, at: Date.now() });
  return norm;
}

export const SANDBOX_HEADERS = {
  "Content-Security-Policy": "sandbox allow-scripts allow-pointer-lock; default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:; connect-src 'self' blob: data:; frame-ancestors 'self'",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-site",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "private, max-age=600",
};
