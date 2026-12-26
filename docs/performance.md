# Performans ölçümü

Üretim derlemesi (`next start`), aynı makinede PostgreSQL 16, demo verisi. Sayfa başına 300 istek, 20 eş zamanlı bağlantı. Ağ gecikmesi içermez.

Üretim: 2026-12-26T18:36:08.884Z · Komut: `node scripts/perf.mjs`

| Sayfa | Ortanca | %95 | İstek/sn | Hata |
|---|---|---|---|---|
| `/` | 104 ms | 598 ms | 74 | 0 |
| `/etkinlikler` | 190 ms | 370 ms | 104 | 0 |
| `/etkinlik/game-jam-2026` | 108 ms | 648 ms | 75 | 0 |
| `/oyunlar` | 114 ms | 478 ms | 88 | 0 |
| `/oyun/ornek-oyun-2026-0` | 95 ms | 475 ms | 89 | 0 |
| `/galeri` | 138 ms | 738 ms | 67 | 0 |
