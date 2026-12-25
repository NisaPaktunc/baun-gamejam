// Basit yük ölçümü: çalışan uygulamaya karşı `node scripts/perf.mjs http://localhost:3000 > docs/performance.md`
const base = process.argv[2] ?? "http://localhost:3000";
const CONCURRENCY = 20, REQUESTS = 300;
const pages = ["/", "/etkinlikler", "/etkinlik/game-jam-2026", "/oyunlar", "/oyun/ornek-oyun-2026-0", "/galeri"];
const rows = [];
for (const p of pages) {
  await fetch(base + p).then((r) => r.arrayBuffer()); // ısınma
  const times = []; let left = REQUESTS, errors = 0;
  const t0 = performance.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (left-- > 0) { const t = performance.now(); const r = await fetch(base + p); await r.arrayBuffer(); if (!r.ok) errors++; times.push(performance.now() - t); }
  }));
  const total = (performance.now() - t0) / 1000;
  times.sort((a, b) => a - b);
  const q = (x) => Math.round(times[Math.floor(times.length * x)]);
  rows.push(`| \`${p}\` | ${q(0.5)} ms | ${q(0.95)} ms | ${Math.round(times.length / total)} | ${errors} |`);
}
console.log(["# Performans ölçümü", "", `Üretim derlemesi (\`next start\`), aynı makinede PostgreSQL 16, demo verisi. Sayfa başına ${REQUESTS} istek, ${CONCURRENCY} eş zamanlı bağlantı. Ağ gecikmesi içermez.`, "", `Üretim: ${new Date().toISOString()} · Komut: \`node scripts/perf.mjs\``, "", "| Sayfa | Ortanca | %95 | İstek/sn | Hata |", "|---|---|---|---|---|", ...rows].join("\n"));
