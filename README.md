# BAÜN Oyun Geliştirme Kampı ve Game Jam Yönetim Platformu

Balıkesir Üniversitesi kamp ve Game Jam etkinliklerinin **başvurudan arşive** tüm süreçlerini yöneten, yıllar boyunca yeniden kullanılabilen modüler web uygulaması.

| | |
|---|---|
| Canlı uygulama | https://baun-gamejam.vercel.app |
| Teknoloji | Next.js 16 (App Router) · TypeScript (strict) · PostgreSQL 16 · Prisma 7 · Zod · Tailwind · Vitest |
| Dokümanlar | [Mimari](docs/architecture.md) · [ER diyagramı](docs/er-diagram.md) · [Yetki matrisi](docs/authorization-matrix.md) · [API](docs/api.md) · [Tehdit analizi](docs/threat-model.md) · [Güvenlik raporu](docs/security-report.md) · [Kabul testleri](docs/acceptance-tests.md) · [Test raporu](docs/test-report.md) · [Performans](docs/performance.md) · [Yedekleme](docs/backup.md) · [Sınırlılıklar](docs/limitations.md) · [Gereksinim karşılığı](docs/requirements.md) · [Teslim listesi](docs/delivery.md) · **[Demo rehberi](docs/demo.md)** |

## Özellikler (Gereksinim 01–20)

Kullanıcı/rol/etkinlik yetkisi · sürümlü etkinlik teması · BAÜN e-postasıyla başvuru ve transkript · ağırlıklı puanlama, öncelikler, asil/yedek · kontenjan kilitli kabul, süreli davet, yedekten otomatik çağrı · eğitim planlama, materyal, soru-cevap · tarife bazlı hakediş, onay, düzeltme kaydı · manuel ve süreli QR yoklama · yaratıcı girdiler · dengeli takım oluşturma · zamanlı tema açıklama, görev, devlog, destek · sürümlü oyun teslimi, HTML5 izole oynatma · jüri, ödül, halkın favorisi · duyuru ve hatırlatmalar · medya ve moderasyon · QR doğrulamalı PDF sertifika · bütçe ve lojistik · arşiv · raporlar (CSV ve PDF). Tüm kurallar `Event.settings` ve ilgili tablolardan yönetilir; kodda sabit değildir.

## Ekranlar
| Rol | Adres | İçerik |
|---|---|---|
| Ziyaretçi | `/`, `/etkinlikler`, `/etkinlik/[slug]`, `/oyunlar`, `/oyun/[slug]`, `/basvuru-takip`, `/belge-dogrula/[seri]` | Tanıtım, girişsiz başvuru takibi, takvim, galeri, HTML5 oynatma, belge doğrulama |
| Katılımcı | `/panel`, `/panel/karakter`, `/panel/kamp`, `/panel/takim`, `/panel/basvurularim`, `/panel/sertifikalar`, `/panel/bildirimler`, `/panel/profil`, `/galeri`, `/yoklama` | Oyun evreni paneli, piksel avatar, devam/materyal/soru-cevap/yaratıcı girdiler, takım alanı ve teslim, başvuru/davet, belgeler, galeri, QR yoklama |
| Organizatör | `/panel/yonetim/[slug]/…` | Genel bakış, CSV ve PDF rapor, aşamalar, başvuru puanlama/seçim, takımlar, eğitim, ekip daveti ve jüri kriterleri, Jam ve destek talepleri, duyurular, e-posta durumu ve şablonları, sonuçlar/ödül/yayın/sertifika, medya moderasyonu, bütçe ve lojistik, hakediş, ayarlar ve tema sürümleri, denetim kaydı |
| Eğitmen | `/panel/egitim`, `/panel/egitim/[id]` | Oturumlar, süreli QR ve manuel yoklama, materyal, soru-cevap, geri bildirim, mentor talepleri, hakediş |
| Jüri | `/panel/juri` | Kriterli değerlendirme, taslak ve kilitli gönderim |
| Yönetici | `/panel/kullanicilar`, `/panel/fakulteler`, `/panel/denetim`, `/panel/yonetim` | Kullanıcı/rol yönetimi, fakülte ve bölümler, sistem geneli işlem kayıtları, yeni etkinlik |

## Kurulum (geliştirme)

Gereksinimler: Node.js 22+, PostgreSQL 16.

```bash
cp .env.example .env            # DATABASE_URL, APP_URL, SESSION_SECRET (≥32 karakter) doldurun
npm install                     # postinstall: prisma generate
npx prisma migrate deploy       # şema + kısıtlar
SEED_DEMO_PASSWORD="Demo12345!" npm run db:seed   # 3 örnek etkinlik + demo hesaplar
npm run dev                     # http://localhost:3000
```

### Demo hesaplar (seed)

Tüm demo hesapların şifresi seed sırasında verilen `SEED_DEMO_PASSWORD` değeridir.

| Rol | E-posta |
|---|---|
| Sistem yöneticisi | `demo-admin@balikesir.edu.tr` |
| Organizatör | `demo-organizator@balikesir.edu.tr` |
| Eğitmen | `demo-egitmen@balikesir.edu.tr` |
| Yardımcı eğitmen | `demo-yardimci@balikesir.edu.tr` |
| Jüri | `demo-juri@balikesir.edu.tr` |
| Katılımcı | `demo-katilimci@ogr.balikesir.edu.tr` |
| Başvuru sahibi | `demo-basvuru@ogr.balikesir.edu.tr` |

Örnek etkinlikler: **2027** (başvurusu açık), **2026** (eğitim tamamlanmış, Jam sürüyor), **2025** (tamamlanmış, arşivlenmiş).

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` / `build` / `start` | Geliştirme / üretim derlemesi / üretim sunucusu |
| `npm run typecheck` · `lint` | Tip ve kod kalitesi kontrolü |
| `npm test` | Birim + entegrasyon testleri (PostgreSQL gerekir) |
| `npm run test:e2e` | Uçtan uca testler (Playwright; seed verisini sıfırlar, dev sunucusunu kendisi açar) |
| `npm run db:migrate` · `db:seed` | Migrasyon oluşturma · örnek veri |
| `node scripts/erd.mjs > docs/er-diagram.md` | ER diyagramını yeniden üret |
| `node scripts/api-doc.mjs > docs/api.md` | API dokümanını yeniden üret |
| `npx tsx scripts/authz-matrix.ts > docs/authorization-matrix.md` | Yetki matrisini koddan yeniden üret (`.env` gerekir) |
| `node scripts/test-report.mjs` | Test raporu (kullanımı dosyanın başında) |
| `node scripts/security-check.mjs` | Çalışan yerel üretim derlemesinde güvenlik kontrolleri (kullanımı dosyanın başında) |
| `node scripts/perf.mjs` | Yük ölçümü |
| `node scripts/live-check.mjs` | Canlı siteyi her demo hesabıyla dener (kullanımı dosyanın başında) |

## Ortam değişkenleri

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `DATABASE_URL` | ✓ | PostgreSQL bağlantısı |
| `DATABASE_URL_UNPOOLED` | Neon | Migrasyonlar için havuzsuz bağlantı (yoksa `DATABASE_URL` kullanılır) |
| `APP_URL` | ✓ | Uygulamanın kök adresi (e-posta bağlantıları, QR) |
| `SESSION_SECRET` | ✓ | ≥32 karakter; oyun oynatma bağlantılarını imzalar |
| `CRON_SECRET` | üretim | `/api/cron` için Bearer anahtarı |
| `SMTP_URL`, `MAIL_FROM` | üretim | E-posta gönderimi (boşsa e-postalar kuyrukta bekler, panelde uyarı görünür). Ör. `smtps://kullanici:uygulama-sifresi@smtp.gmail.com:465` |
| `NEXT_PUBLIC_MAX_UPLOAD_MB` | | Bir dosyanın en büyük boyutu, MB (varsayılan 100; Vercel’de 25) |
| `STORAGE_DIR` | | Dosya depolama dizini (varsayılan `.storage`) |
| `STORAGE_DRIVER` | Vercel | `db` ise dosyalar PostgreSQL’de saklanır (Vercel’in dosya sistemi kalıcı değildir) |
| `GAME_ORIGIN` | önerilir | HTML5 oyunların servis edileceği ayrı alan adı |
| `GITHUB_TOKEN` | | GitHub API hız sınırını yükseltir (opsiyonel) |

Gizli değerler yalnızca ortam değişkenlerinde tutulur; `.env*` dosyaları depoya girmez.

## Canlıya alma

1. PostgreSQL oluşturun (ör. Neon) ve `DATABASE_URL`'i alın.
2. Depoyu Vercel'e bağlayın; yukarıdaki değişkenleri **Production** ortamına girin (`STORAGE_DRIVER=db` dahil).
3. Build komutu: `prisma migrate deploy && next build`.
4. `vercel.json` cron'u `/api/cron`'u günde bir çağırır; ayrıca panel ve etkinlik sayfası ziyaretleri aynı işleri en çok 10 dakikada bir tetikler. Ziyaret olmasa da 10 dakikalık sıklık isteniyorsa `.github/workflows/cron.yml` kullanılır (repo secret: `APP_URL`, `CRON_SECRET`; repo değişkeni `CRON_ENABLED=true`).
5. İlk kurulumda bir kez `npm run db:seed` (veya yalnızca yönetici hesabı) çalıştırın.

Örnek veriyi canlıya elle yüklemek için GitHub’da Actions › **Demo verisi yükle (elle)** iş akışı vardır (repo secret: `PROD_DATABASE_URL`, `SEED_DEMO_PASSWORD`). Demo hesaplarını ve örnek etkinlikleri sıfırlar.

Ortamlar: geliştirme (`.env`), test (CI'da izole `postgres:16`), üretim (Vercel ortam değişkenleri).

## Klasör yapısı

```
src/app/        Sayfalar, route handler'lar, server action'lar (yalnızca giriş katmanı)
src/modules/    İş mantığı: <modül>/*.service.ts (kural + yetki), *.schema.ts (Zod)
src/lib/        Ortak: db, env, errors, authz, audit, rate-limit, crypto, csv
prisma/         Şema, migrasyonlar, seed
tests/          unit/ (saf fonksiyonlar) · integration/ (gerçek DB ile servisler) · e2e/ (tarayıcı akışları)
scripts/        Belge, rapor ve ölçüm üreten betikler
docs/           Teknik belgeler
```
