/**
 * Canlı site duman testi: her demo hesabıyla giriş yapar, o rolün sayfalarını açar; istenirse 9,5 MB transkript
 * yükleyip geri indirir. Kullanım: APP_URL=… SEED_DEMO_PASSWORD=… [CHECK_UPLOAD=true] node scripts/live-check.mjs
 * CHECK_UPLOAD, demo başvuru sahibinin transkriptini değiştirir; sonrasında demo verisi yeniden yüklenmelidir.
 */
import { chromium } from "@playwright/test";

const { APP_URL, SEED_DEMO_PASSWORD: password, CHECK_UPLOAD, PW_CHROMIUM_PATH } = process.env;
if (!APP_URL || !password) throw new Error("APP_URL ve SEED_DEMO_PASSWORD gerekli.");
const base = APP_URL.replace(/\/$/, "");
const student = "ogr.balikesir.edu.tr", staff = "balikesir.edu.tr";
const manage = ["", "/basvurular", "/takimlar", "/egitim-juri", "/jam", "/duyurular", "/sonuclar", "/medya", "/butce", "/hakedis", "/ayarlar", "/denetim"].map((s) => `/panel/yonetim/game-jam-2026${s}`);
const common = ["/panel", "/panel/bildirimler", "/panel/profil", "/panel/sertifikalar", "/galeri", "/oyunlar"];
const ACCOUNTS = {
  [`demo-katilimci@${student}`]: [...common, "/panel/kamp", "/panel/takim", "/panel/karakter", "/panel/basvurularim"],
  [`demo-basvuru@${student}`]: [...common, "/panel/basvurularim", "/etkinlik/game-jam-2027/basvuru"],
  [`demo-organizator@${staff}`]: [...common, "/panel/yonetim", ...manage],
  [`demo-egitmen@${staff}`]: [...common, "/panel/egitim"],
  [`demo-yardimci@${staff}`]: [...common, "/panel/egitim"],
  [`demo-juri@${staff}`]: [...common, "/panel/juri"],
  [`demo-admin@${staff}`]: [...common, "/panel/kullanicilar", "/panel/fakulteler", "/panel/denetim", "/panel/yonetim"],
};

const problems = [];
const browser = await chromium.launch({ executablePath: PW_CHROMIUM_PATH || undefined });

async function checkAccount(email, paths) {
  const page = await (await browser.newContext()).newPage();
  const fail = (what) => problems.push(`${email}: ${what}`);
  page.on("pageerror", (e) => fail(`${new URL(page.url()).pathname} betik hatası: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 500) fail(`${r.status()} ${new URL(r.url()).pathname}`); });
  await page.goto(`${base}/giris`);
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", password);
  await page.click("button[type=submit]");
  try { await page.waitForURL(/\/panel/, { waitUntil: "commit", timeout: 30_000 }); } catch { return fail("giriş yapılamadı"); }
  for (const p of paths) {
    const r = await page.goto(base + p, { waitUntil: "load" });
    if (!r?.ok()) fail(`${p} → ${r?.status()}`);
    else if (new URL(page.url()).pathname === "/giris") fail(`${p} girişe yönlendirdi`);
    else await page.locator("h1").first().waitFor({ timeout: 20_000 }).catch(() => fail(`${p} başlığı görünmedi`));
  }
  console.log(`✓ ${email}: ${paths.length} sayfa gezildi`);
  return page;
}

async function checkUpload(page) {
  const size = 9_961_472;
  const pdf = Buffer.concat([Buffer.from(`%PDF-1.4\n1 0 obj<< /Type /Catalog >>endobj\n2 0 obj<< /Length ${size} >>\nstream\n`), Buffer.alloc(size, 65), Buffer.from("\nendstream endobj\ntrailer<< /Root 1 0 R >>\n%%EOF\n")]);
  await page.goto(`${base}/etkinlik/game-jam-2027/basvuru`);
  const before = await page.locator("input[name=existingTranscriptId]").inputValue();
  await page.setInputFiles("input[name=transcript]", { name: "buyuk-transkript.pdf", mimeType: "application/pdf", buffer: pdf });
  await page.getByRole("button", { name: /Başvuruyu güncelle/ }).click();
  await page.waitForURL(/kaydedildi=1/, { timeout: 90_000 });
  await page.goto(`${base}/etkinlik/game-jam-2027/basvuru`);
  const id = await page.locator("input[name=existingTranscriptId]").inputValue();
  if (id === before) return problems.push("büyük transkript kaydedilmedi");
  const r = await page.request.get(`${base}/api/files/${id}`);
  const body = r.ok() ? await r.body() : Buffer.alloc(0);
  if (!body.equals(pdf)) return problems.push(`büyük transkript geri indirilemedi (${r.status()}, ${body.length} bayt)`);
  console.log("✓ 9,5 MB transkript yüklendi ve aynen geri indirildi");
}

const pages = await Promise.all(Object.entries(ACCOUNTS).map(async ([email, paths]) => [email, await checkAccount(email, paths).catch((e) => { problems.push(`${email}: ${e.message.split("\n")[0]}`); })]));
const by = Object.fromEntries(pages);
const org = by[`demo-organizator@${staff}`];
if (org) {
  // Demo verisi yeniden yüklenirse bu etkinliklerdeki gerçek başvurular da silinir; yalnızca sayısı yazılır.
  for (const slug of ["game-jam-2027", "game-jam-2026", "game-jam-2025"]) {
    await org.goto(`${base}/panel/yonetim/${slug}`);
    const href = await org.locator("a[href*='/api/export/basvurular']").first().getAttribute("href", { timeout: 20_000 }).catch(() => null);
    const csv = href ? await (await org.request.get(base + href)).text() : null;
    if (csv === null) { problems.push(`${slug}: başvuru listesi okunamadı`); continue; }
    const emails = csv.match(/[^\s;,"@]+@[^\s;,"]+/g) ?? [];
    const real = new Set(emails.filter((e) => !e.startsWith("demo-")));
    console.log(`${real.size ? "!" : "✓"} ${slug}: ${new Set(emails).size} başvuru, ${real.size} tanesi demo hesabı değil`);
  }
  await org.goto(`${base}/panel/yonetim/game-jam-2026/duyurular`);
  await org.locator("h1").first().waitFor();
  console.log((await org.getByText(/SMTP/).count()) ? "! E-posta (SMTP) ayarı canlıda YOK: e-postalar kuyrukta bekliyor" : "✓ E-posta (SMTP) ayarı var");
}
if (CHECK_UPLOAD === "true" && by[`demo-basvuru@${student}`]) await checkUpload(by[`demo-basvuru@${student}`]).catch((e) => problems.push(`yükleme: ${e.message.split("\n")[0]}`));
await browser.close();
if (problems.length) { console.error(`\n${problems.length} sorun:\n- ${problems.join("\n- ")}`); process.exit(1); }
console.log("\nSorun yok.");
