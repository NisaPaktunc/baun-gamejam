// Tekrarlanabilir test raporu: npx vitest run --reporter=json --outputFile=.test-results.json && node scripts/test-report.mjs > docs/test-report.md
import { readFileSync } from "node:fs";
const r = JSON.parse(readFileSync(".test-results.json", "utf8"));
const out = ["# Test raporu", "", `Üretim: ${new Date(r.startTime).toISOString()} · Komut: \`npx vitest run\``, "",
  `**Sonuç:** ${r.numPassedTests}/${r.numTotalTests} test geçti, ${r.numFailedTests} başarısız · ${r.numTotalTestSuites} test grubu`, "",
  "Testler gerçek PostgreSQL üzerinde çalışır (CI'da `postgres:16` servisi). Yalnızca sentetik veri kullanılır.", ""];
for (const f of r.testResults) {
  out.push(`## \`${f.name.replace(/^.*?tests\//, "tests/")}\``, "", "| Durum | Test | Süre |", "|---|---|---|");
  for (const t of f.assertionResults) out.push(`| ${t.status === "passed" ? "✅" : "❌"} | ${[...t.ancestorTitles, t.title].join(" › ")} | ${Math.round(t.duration ?? 0)} ms |`);
  out.push("");
}
process.stdout.write(out.join("\n"));
