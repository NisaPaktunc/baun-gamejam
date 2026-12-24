# Performans ölçümü

Üretim derlemesi (`next start`), aynı makinede PostgreSQL 16, demo verisi. Sayfa başına 300 istek, 20 eş zamanlı bağlantı. Ağ gecikmesi içermez.

Üretim: 2026-12-24T06:45:14.793Z · Komut: `node scripts/perf.mjs`

| Sayfa | Ortanca | %95 | İstek/sn | Hata |
|---|---|---|---|---|
| `/` | 88 ms | 603 ms | 77 | 0 |
| `/etkinlikler` | 187 ms | 363 ms | 111 | 0 |
| `/etkinlik/game-jam-2026` | 110 ms | 573 ms | 78 | 0 |
| `/oyunlar` | 79 ms | 512 ms | 91 | 0 |
| `/oyun/ornek-oyun-2026-0` | 73 ms | 467 ms | 97 | 0 |
| `/galeri` | 123 ms | 605 ms | 75 | 0 |
