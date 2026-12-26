// Tekrarlanabilir test raporu:
//   npx vitest run --reporter=json --outputFile=.test-results.json
//   npx playwright test --trace off --reporter=json > .e2e-results.json
//   node scripts/test-report.mjs .e2e-results.json > docs/test-report.md   (uçtan uca sonuç dosyası isteğe bağlı, birden fazla olabilir)
import { readFileSync } from "node:fs";
const r = JSON.parse(readFileSync(".test-results.json", "utf8"));
const e2e = [];
const collect = (s) => { (s.suites ?? []).forEach(collect); (s.specs ?? []).forEach((x) => e2e.push(x)); };
let e2eStart = null;
for (const f of process.argv.slice(2)) {
  const text = readFileSync(f, "utf8");
  const report = JSON.parse(text.slice(text.search(/^\{/m))); // başta demo verisi betiğinin çıktısı olabilir
  e2eStart ??= report.stats.startTime;
  collect(report);
}
const out = ["# Test raporu", "",
  "Testler gerçek PostgreSQL üzerinde çalışır (CI'da `postgres:16` servisi). Yalnızca sentetik veri kullanılır.", "",
  "| Tür | Komut | Çalıştırma | Geçen | Başarısız |", "|---|---|---|---|---|",
  `| Birim ve entegrasyon | \`npx vitest run\` | ${new Date(r.startTime).toISOString()} | ${r.numPassedTests}/${r.numTotalTests} | ${r.numFailedTests} |`];
if (e2e.length) {
  const passed = e2e.filter((x) => x.ok).length;
  out.push(`| Uçtan uca (tarayıcı, üretim derlemesi) | \`npx playwright test\` | ${e2eStart} | ${passed}/${e2e.length} | ${e2e.length - passed} |`);
}
out.push("", "Kabul testlerinin karşılığı: [kabul testleri](acceptance-tests.md). Güvenlik: [güvenlik raporu](security-report.md). Yük ölçümü: [performans](performance.md).", "");
for (const f of r.testResults) {
  out.push(`## \`${f.name.replace(/^.*?tests\//, "tests/")}\``, "", "| Durum | Test | Süre |", "|---|---|---|");
  for (const t of f.assertionResults) out.push(`| ${t.status === "passed" ? "✅" : "❌"} | ${[...t.ancestorTitles, t.title].join(" › ")} | ${Math.round(t.duration ?? 0)} ms |`);
  out.push("");
}
if (e2e.length) {
  out.push("## `tests/e2e/flows.spec.ts`", "", "| Durum | Akış | Süre |", "|---|---|---|");
  for (const x of e2e) out.push(`| ${x.ok ? "✅" : "❌"} | ${x.title} | ${(x.tests[0].results.at(-1).duration / 1000).toFixed(1)} sn |`);
  out.push("");
}
process.stdout.write(out.join("\n"));
