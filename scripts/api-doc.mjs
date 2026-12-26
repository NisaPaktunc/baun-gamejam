// Servis katmanı API'sini belgeler: node scripts/api-doc.mjs > docs/api.md
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = new URL("../src/", import.meta.url).pathname;
const out = ["# API", "", "Otomatik üretilir: `node scripts/api-doc.mjs > docs/api.md`.", "",
  "Uygulama iki tür giriş noktası sunar: **HTTP route'ları** (`src/app/api/**`) ve **server action / servis fonksiyonları** (`src/modules/**`).",
  "Kullanıcı adına çalışan servis fonksiyonları ilk parametre olarak `Principal` (oturumdaki kullanıcı) alır, girdiyi Zod ile doğrular ve yetkiyi sunucuda kontrol eder. İstisnalar: giriş öncesi işlemler (giriş, girişsiz başvuru, şifre sıfırlama), zamanlanmış işler (yalnızca `/api/cron` çağırır) ve saf yardımcı fonksiyonlar.",
  "Hatalar `{ \"error\": \"…\" }` gövdesi ve uygun durum koduyla döner: 401 giriş gerekli, 403 yetki yok, 404 bulunamadı, 409 çakışma, 422 geçersiz girdi, 429 çok fazla deneme.", "",
  "## HTTP route'ları", "",
  "| Yöntem | Yol | Açıklama |", "|---|---|---|",
  "| GET | `/api/files/{id}` | Dosya indirme (özel dosyalar yalnızca yetkiliye, `attachment` + sandbox CSP; videoda `Range` desteği) |",
  "| POST | `/api/uploads` | 4 MB'ı aşan dosya için parçalı yükleme başlatır: `{ name, size }` → `{ id }` (ziyaretçi en fazla 10 MB; hız sınırlı) |",
  "| PUT | `/api/uploads/{id}?i={sıra}` | Dosyanın bir parçasını (ham bayt, en fazla 3 MB) geçici saklar; yalnızca yüklemeyi başlatan |",
  "| GET | `/api/export/{rapor, rapor-pdf, basvurular, butce, hakedis}?event={id}` | CSV ve PDF dışa aktarma (yetki serviste) |",
  "| GET | `/api/certificates/{id}/pdf` | Belge PDF'i (sahibi veya organizatör) |",
  "| GET | `/api/play/{imzalı-token}/{dosya}` | HTML5 oyun dosyası (sandbox CSP, opak köken) |",
  "| GET | `/api/cron` | Zamanlanmış işler: davet süresi, duyuru, hatırlatma, e-posta kuyruğu, veri saklama temizliği (`Authorization: Bearer CRON_SECRET`) |",
  "| GET | `/belge-dogrula/{seri}` | Herkese açık belge doğrulama sayfası |", "",
  "## Servis fonksiyonları", ""];
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk(path.join(root, "modules")).filter((f) => f.endsWith(".ts")).sort()) {
  const src = readFileSync(f, "utf8");
  const fns = [...src.matchAll(/(?:\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*)?export (?:async )?function (\w+)\(([^)]*)\)/g)];
  if (!fns.length) continue;
  out.push(`### \`${path.relative(root, f)}\``, "", "| Fonksiyon | Açıklama |", "|---|---|");
  for (const [, doc, name] of fns) {
    const d = (doc ?? "").replace(/\s*\*\s?/g, " ").replace(/\s+/g, " ").trim().replace(/\|/g, "\\|");
    out.push(`| \`${name}\` | ${d || "—"} |`);
  }
  out.push("");
}
process.stdout.write(out.join("\n"));
