# Performans ölçümü

Üretim derlemesi (`next start`), aynı makinede PostgreSQL 16, demo verisi. Sayfa başına 300 istek, 20 eş zamanlı bağlantı. Ağ gecikmesi içermez.

Üretim: 2026-12-26T19:08:20.763Z · Komut: `node scripts/perf.mjs`

| Sayfa | Ortanca | %95 | İstek/sn | Hata |
|---|---|---|---|---|
| `/` | 78 ms | 509 ms | 90 | 0 |
| `/etkinlikler` | 192 ms | 284 ms | 129 | 0 |
| `/etkinlik/game-jam-2026` | 118 ms | 435 ms | 93 | 0 |
| `/oyunlar` | 98 ms | 349 ms | 115 | 0 |
| `/oyun/ornek-oyun-2026-0` | 126 ms | 362 ms | 114 | 0 |
| `/galeri` | 101 ms | 524 ms | 84 | 0 |
