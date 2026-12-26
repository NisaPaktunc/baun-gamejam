# Teslim listesi (ödev bölüm 27)

| İstenen | Yer |
|---|---|
| Canlı URL (HTTPS) | https://baun-gamejam.vercel.app |
| GitHub URL | https://github.com/nisapaktunc/baun-gamejam |
| README, kurulum ve deploy | [README](../README.md) |
| Teknoloji gerekçeleri ve mimari | [architecture.md](architecture.md) |
| ER diyagramı | [er-diagram.md](er-diagram.md) |
| Yetki matrisi | [authorization-matrix.md](authorization-matrix.md) |
| API | [api.md](api.md) |
| Tehdit analizi | [threat-model.md](threat-model.md) |
| Test raporu | [test-report.md](test-report.md), [kabul testleri](acceptance-tests.md), [performans](performance.md) |
| Güvenlik raporu | [security-report.md](security-report.md), [güvenlik kontrolleri](security-checks.md) |
| Yedekleme ve geri yükleme | [backup.md](backup.md) |
| Bilinen sınırlılıklar, veri saklama | [limitations.md](limitations.md) |
| Demo rol hesapları ve sunum akışı | [demo.md](demo.md) |
| Örnek veri, migrasyon, test kodları | `prisma/seed.ts`, `prisma/migrations/`, `tests/` |
| Üç örnek etkinlik | 2027 başvurusu açık · 2026 Jam aşamasında · 2025 arşivlenmiş |
| Sürüm notları | [CHANGELOG](../CHANGELOG.md) |

## Canlı deneme

26 Aralık 2026'da `scripts/live-check.mjs` canlı sitede çalıştırıldı (GitHub Actions › **Canlı siteyi dene**): 7 demo hesabının tamamı giriş yaptı, rollerine ait 67 sayfa hatasız açıldı, 9,5 MB'lık transkript yüklenip aynen geri indirildi.

## Teslimden hemen önce

- [ ] Canlıda `SMTP_URL` ve `MAIL_FROM` tanımlanmalı. 26 Aralık 2026 itibarıyla tanımlı değil: e-postalar kuyrukta bekliyor, kabul edilen adaya aktivasyon bağlantısı ulaşmıyor.
- [ ] Depo özel (private) durumda. Değerlendirecek kişiye GitHub'da erişim verilmeli ya da depo herkese açılmalı.
- [ ] Canlıdaki demo verisi yenilenmeli: örnek etkinliklerin tarihleri verinin yüklendiği güne göre hesaplanır.
- [ ] Canlıdaki demo hesaplarının parolası belgelerdeki örnek paroladan farklıdır; değerlendirene ayrıca iletilmeli.
