// Çalışan üretim derlemesine karşı uçtan uca güvenlik kontrolleri (yalnızca yerel, demo verisi yüklü ortamda çalıştırın).
// node scripts/security-check.mjs http://localhost:3000 > docs/security-checks.md
// Ortam: DATABASE_URL (demo verisinin bulunduğu veritabanı), SEED_DEMO_PASSWORD, SESSION_SECRET (sızıntı taraması için).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
if (!/^http:\/\/localhost[:/]/.test(`${base}/`)) throw new Error("Bu betik yanlış parola denemesi de yapar; yalnızca localhost'ta çalıştırın.");
const { DATABASE_URL, SEED_DEMO_PASSWORD, SESSION_SECRET } = process.env;
if (!DATABASE_URL || !SEED_DEMO_PASSWORD || !SESSION_SECRET) throw new Error("DATABASE_URL, SEED_DEMO_PASSWORD ve SESSION_SECRET gerekli.");

const rows = [];
const check = (area, name, ok, seen) => rows.push({ area, name, ok: !!ok, seen });

const dbUrl = new URL(DATABASE_URL);
dbUrl.search = ""; // Prisma'ya özgü ?schema= parametresi
const db = new pg.Client({ connectionString: dbUrl.href });
await db.connect();
const one = async (sql, args = []) => (await db.query(sql, args)).rows[0];

const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
let loginRequest;
async function login(email) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on("request", (r) => { if (r.method() === "POST" && r.headers()["next-action"]) loginRequest ??= { url: r.url(), headers: r.headers(), body: r.postDataBuffer() }; });
  await page.goto(`${base}/giris`);
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", SEED_DEMO_PASSWORD);
  await Promise.all([page.waitForURL(/\/panel/, { waitUntil: "commit" }), page.click("button[type=submit]")]);
  return { ctx, get: (p) => ctx.request.get(base + p, { maxRedirects: 0 }) };
}
const status = async (who, p) => (who ? (await who.get(p)).status() : (await fetch(base + p, { redirect: "manual" })).status);

const [participant, organizer, instructor, admin] = [
  await login("demo-katilimci@ogr.balikesir.edu.tr"),
  await login("demo-organizator@balikesir.edu.tr"),
  await login("demo-egitmen@balikesir.edu.tr"),
  await login("demo-admin@balikesir.edu.tr"),
];
const event = (await one(`SELECT id FROM "Event" WHERE slug = 'game-jam-2026'`)).id;
const me = (await one(`SELECT id FROM "User" WHERE email = 'demo-katilimci@ogr.balikesir.edu.tr'`)).id;
const transcript = (await one(`SELECT f.id FROM "FileObject" f JOIN "Application" a ON a."transcriptFileId" = f.id WHERE a."eventId" = $1 AND f."ownerId" <> $2 LIMIT 1`, [event, me])).id;
const certificate = (await one(`SELECT id FROM "Certificate" WHERE "userId" <> $1 LIMIT 1`, [me])).id;

// Kimlik doğrulama ve oturum
const cookie = (await participant.ctx.cookies()).find((c) => c.name.endsWith("sid"));
check("Oturum", "Çerez `__Host-` önekli, HttpOnly, Secure, SameSite=Lax", cookie?.name === "__Host-sid" && cookie.httpOnly && cookie.secure && cookie.sameSite === "Lax", cookie?.name);
check("Oturum", "Çerezdeki değer veritabanında düz metin olarak bulunmuyor", !(await one(`SELECT 1 FROM "Session" s WHERE s::text LIKE '%' || $1 || '%'`, [cookie.value])), "eşleşme yok");

const replay = (headers, body) => {
  const h = Object.fromEntries(Object.entries({ ...loginRequest.headers, ...headers }).filter(([k]) => !k.startsWith(":") && !["cookie", "content-length", "host"].includes(k)));
  return fetch(loginRequest.url, { method: "POST", headers: h, body, redirect: "manual" });
};
const sameOrigin = await replay({}, loginRequest.body);
check("CSRF", "Kontrol: kendi kaynağından giriş isteği oturum açar", /sid=/.test(sameOrigin.headers.get("set-cookie") ?? ""), `HTTP ${sameOrigin.status}`);
const crossOrigin = await replay({ origin: "https://saldirgan.example" }, loginRequest.body);
check("CSRF", "Yabancı `Origin` ile gönderilen aynı istek reddedilir, oturum açılmaz", crossOrigin.status >= 400 && !/sid=/.test(crossOrigin.headers.get("set-cookie") ?? ""), `HTTP ${crossOrigin.status}`);

// Gövdedeki e-posta ve parola değiştirilir; ikisi de çok parçalı form alanıdır.
const withCredentials = (email, password) => loginRequest.body.toString("latin1")
  .replace("demo-katilimci@ogr.balikesir.edu.tr", email).replace(SEED_DEMO_PASSWORD, password);
const target = `yok-${Date.now()}@ogr.balikesir.edu.tr`;
const attempts = [];
for (let i = 0; i < 12; i++) attempts.push(await (await replay({}, Buffer.from(withCredentials(target, "YanlisSifre123"), "latin1"))).text());
const firstLimited = attempts.findIndex((t) => t.includes("Çok fazla deneme")) + 1;
check("Hız sınırı", "Aynı e-postaya art arda hatalı giriş sınırlanır", firstLimited > 1 && firstLimited <= 11, `${firstLimited || "hiçbir"}. denemede engellendi`);
const sqlLogin = await replay({}, Buffer.from(withCredentials("x' OR '1'='1", "x' OR '1'='1"), "latin1"));
check("Enjeksiyon", "Giriş formunda SQL enjeksiyonu denemesi oturum açmaz", sqlLogin.status < 500 && !/sid=/.test(sqlLogin.headers.get("set-cookie") ?? ""), `HTTP ${sqlLogin.status}`);

// Yetkilendirme: aynı kaynak farklı kimliklerle istenir
const kinds = ["rapor", "rapor-pdf", "basvurular", "butce", "hakedis"];
for (const [label, who, want] of [["oturumsuz", null, 401], ["katılımcı", participant, 403], ["eğitmen", instructor, 403], ["organizatör (kontrol)", organizer, 200]]) {
  const got = await Promise.all(kinds.map((k) => status(who, `/api/export/${k}?event=${event}`)));
  check("Yetki", `Dışa aktarma uçları (${kinds.length} rapor), ${label}: ${want}`, got.every((s) => s === want), got.join(", "));
}
for (const [label, who, want] of [["oturumsuz", null, 401], ["başka katılımcı", participant, 404], ["organizatör (kontrol)", organizer, 200]]) {
  const got = await status(who, `/api/files/${transcript}`);
  check("Yetki", `Öğrenci transkripti, ${label}: ${want}`, got === want, `HTTP ${got}`);
}
for (const [label, who] of [["oturumsuz", null], ["başka katılımcı", participant]]) {
  const got = await status(who, `/api/certificates/${certificate}/pdf`);
  check("Yetki", `Başkasının belge PDF'i, ${label}: reddedilir`, [401, 403, 404].includes(got), `HTTP ${got}`);
}
const auditVisible = await Promise.all([participant, instructor, organizer, admin].map(async (who) => (await (await who.get("/panel/denetim")).text()).includes("kayıt · sayfa")));
check("Yetki", "Sistem geneli denetim kaydı katılımcıya, eğitmene ve organizatöre kapalı; yöneticiye açık (kontrol)", auditVisible.join() === "false,false,false,true", auditVisible.map((v) => (v ? "açık" : "kapalı")).join(", "));
const cron = [await status(null, "/api/cron"), (await fetch(`${base}/api/cron`, { headers: { Authorization: "Bearer yanlis" } })).status];
check("Yetki", "`/api/cron` anahtarsız ve yanlış anahtarla reddedilir", cron.every((s) => s === 401), cron.join(", "));
const bad = await fetch(`${base}/api/export/rapor?event=x`);
check("Hata yönetimi", "Biçimi bozuk kimlik sunucu hatası üretmez", bad.status === 422, `HTTP ${bad.status}`);

// Dosya yanıtı
const file = (await organizer.get(`/api/files/${transcript}`)).headers();
check("Dosya", "Özel dosya `attachment`, `no-store` ve `sandbox` politikasıyla iner", /^attachment/.test(file["content-disposition"]) && /no-store/.test(file["cache-control"]) && /sandbox/.test(file["content-security-policy"]), "üç başlık da var");

// Parçalı yükleme
const tooBig = await fetch(`${base}/api/uploads`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "t.pdf", size: 11 * 1024 * 1024 }) });
check("Yükleme", "Ziyaretçi 10 MB üstünde yükleme başlatamaz", tooBig.status === 422, `HTTP ${tooBig.status}`);
const { id: uploadId } = await (await participant.ctx.request.post(`${base}/api/uploads`, { data: { name: "t.pdf", size: 5 } })).json();
const chunkUrl = `${base}/api/uploads/${uploadId}?i=0`, chunk = Buffer.from("%PDF-");
const puts = [(await fetch(chunkUrl, { method: "PUT", body: chunk })).status, (await organizer.ctx.request.put(chunkUrl, { data: chunk })).status(), (await participant.ctx.request.put(chunkUrl, { data: chunk })).status()];
check("Yükleme", "Başkasının yüklemesine parça eklenemez (oturumsuz, başka kullanıcı: 404); sahibi ekler (kontrol: 204)", puts.join() === "404,404,204", puts.join(", "));

// Girdi yansıtma
const xss = "<script>alert(1)</script>";
for (const p of [`/etkinlikler?q=${encodeURIComponent(xss)}`, `/belge-dogrula/${encodeURIComponent(xss)}`]) {
  const r = await fetch(base + p);
  check("XSS", `\`${p.split(/[?<%]/)[0]}\` adresindeki betik sayfaya ham olarak yazılmaz`, !(await r.text()).includes(xss), `HTTP ${r.status}`);
}
const sql = await fetch(`${base}/etkinlikler?q=${encodeURIComponent("' OR 1=1; DROP TABLE \"User\"; --")}`);
check("Enjeksiyon", "Aramada SQL enjeksiyonu denemesi hata üretmez", sql.ok && !/syntax error|prisma/i.test(await sql.text()), `HTTP ${sql.status}`);

// HTML5 oyun izolasyonu
const gamePage = await (await browser.newContext()).newPage();
await gamePage.goto(`${base}/oyun/ornek-oyun-2026-0`);
const src = new URL(await gamePage.locator("iframe").getAttribute("src"), base);
const game = await fetch(src);
const gameCsp = game.headers.get("content-security-policy") ?? "";
check("Oyun izolasyonu", "Oyun yanıtı `sandbox` politikasıyla gelir, `allow-same-origin` yok", game.ok && gameCsp.startsWith("sandbox") && !gameCsp.includes("allow-same-origin"), `HTTP ${game.status}`);
const seg = src.pathname.split("/"); // ["", "api", "play", token, "index.html"]
const forged = [...seg]; forged[3] = `${seg[3].slice(0, -4)}AAAA`;
const got = [await status(null, forged.join("/")), await status(null, [...seg.slice(0, 4), "..%2f..%2fpackage.json"].join("/"))];
check("Oyun izolasyonu", "Değiştirilmiş imza ve üst dizine çıkan yol reddedilir", got.every((s) => s === 404), got.join(", "));

// Başlıklar ve sızıntı
const h = (await fetch(`${base}/`)).headers;
const wanted = { "content-security-policy": /frame-ancestors 'none'/, "strict-transport-security": /max-age=\d{8}/, "x-content-type-options": /nosniff/, "x-frame-options": /DENY/, "referrer-policy": /strict-origin/, "permissions-policy": /microphone=\(\)/ };
const missing = Object.entries(wanted).filter(([k, re]) => !re.test(h.get(k) ?? "")).map(([k]) => k);
check("Başlıklar", "CSP, HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy", !missing.length, missing.length ? `eksik: ${missing.join(", ")}` : "tamamı var");
check("Başlıklar", "Sunucu teknolojisi `X-Powered-By` ile açıklanmıyor", !h.get("x-powered-by"), "başlık yok");
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const assets = walk(".next/static").filter((f) => /\.(js|css|json|txt|map)$/.test(f));
const leaks = assets.filter((f) => { const s = readFileSync(f, "utf8"); return [SESSION_SECRET, DATABASE_URL, "SESSION_SECRET", "DATABASE_URL", "SMTP_URL", "CRON_SECRET"].some((x) => s.includes(x)); });
check("Gizli bilgi", "Tarayıcıya giden dosyalarda gizli anahtar veya adı yok", assets.length > 0 && !leaks.length, `${assets.length} dosya tarandı`);

await browser.close();
await db.end();

const failed = rows.filter((r) => !r.ok).length;
console.log(["# Çalışan uygulamada güvenlik kontrolleri", "",
  `Üretim: ${new Date().toISOString()} · Komut: \`node scripts/security-check.mjs\``, "",
  `**Sonuç:** ${rows.length - failed}/${rows.length} kontrol geçti, ${failed} başarısız`, "",
  "Yerel üretim derlemesine (`next build` + `next start`) ve sentetik demo verisine karşı gerçek HTTP istekleriyle yapılır. “Kontrol” satırları, engelin herkese değil yalnızca yetkisize uygulandığını gösterir.", "",
  "| Alan | Kontrol | Sonuç | Görülen |", "|---|---|:-:|---|",
  ...rows.map((r) => `| ${r.area} | ${r.name} | ${r.ok ? "✅" : "❌"} | ${r.seen} |`)].join("\n"));
process.exitCode = failed ? 1 : 0;
