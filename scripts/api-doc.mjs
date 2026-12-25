// Servis katmanı API'sini belgeler: node scripts/api-doc.mjs > docs/api.md
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = new URL("../src/", import.meta.url).pathname;
const out = ["# API", "", "Otomatik üretilir: `node scripts/api-doc.mjs > docs/api.md`.", "",
  "Uygulama iki tür giriş noktası sunar: **HTTP route'ları** (`src/app/api/**`) ve **server action / servis fonksiyonları** (`src/modules/**`).",
  "Tüm servis fonksiyonları ilk parametre olarak `Principal` (oturumdaki kullanıcı) alır, girdiyi Zod ile doğrular ve yetkiyi sunucuda kontrol eder.", "",
  "## HTTP route'ları", "",
  "| Yöntem | Yol | Açıklama |", "|---|---|---|",
  "| GET | `/api/files/{id}` | Dosya indirme (özel dosyalar yalnızca yetkiliye, `attachment` + sandbox CSP; videoda `Range` desteği) |",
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
