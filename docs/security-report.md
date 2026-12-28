# Güvenlik raporu

Tarih: 28 Aralık 2026 · Kapsam: ödevin 22, 23 ve 24. bölümleri · Tehditler ve kontroller: [tehdit analizi](threat-model.md)

## Sonuç

Çalıştırılan kontrollerde açık kalan yüksek veya orta önemde bir bulgu yok. İnceleme sırasında bir hata düzeltildi; düşük önemde beş konu aşağıda açık olarak duruyor.

Bu, geliştirme sırasında yapılan bir öz değerlendirmedir. Bağımsız bir sızma testi ya da OWASP ASVS'nin madde madde denetimi yapılmadı.

## Ne çalıştırıldı?

| Kontrol | Ortam | Sonuç |
|---|---|---|
| Güvenlik davranışı içeren birim ve entegrasyon testleri | Yerel, PostgreSQL 16 | Tamamı geçti ([test raporu](test-report.md)) |
| 29 HTTP kontrolü: oturum çerezi, CSRF, hız sınırı, enjeksiyon, yetki, dosya, parçalı yükleme, oyun izolasyonu, başlıklar, gizli bilgi | Yerel üretim derlemesi, demo verisi | 29/29 ([ayrıntı](security-checks.md)) |
| `npm audit` (geliştirme bağımlılıkları dahil) | Kilit dosyası | 0 bilinen açık |
| Git geçmişinde gizli bilgi araması: `.env`, anahtar ve yedek dosyaları, yaygın anahtar biçimleri, veritabanı ve SMTP adresleri | Tüm geçmiş | Bulunmadı (yalnızca yerel ve örnek değerler) |
| Canlı sitenin yanıt başlıkları ve oturumsuz istekler | https://baun-gamejam.vercel.app | HTTP, HTTPS'ye yönleniyor; CSP, HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` var; `/api/cron` anahtarsız 401, `/.env` 404 |

CI her gönderimde testleri ve `npm audit` kontrolünü (yüksek ve kritik açıklar, üretim bağımlılıkları) tekrarlar.

## Gereksinimlere göre durum

| Gereksinim | Uygulama | Kanıt |
|---|---|---|
| **22** Parola özeti | Argon2id | `auth.test.ts` |
| Oturum yönetimi ve iptali | Veritabanında yalnızca özeti tutulan oturum; 24 saat boşta, 7 gün toplam süre; şifre değişince ve hesap pasifleşince geçersiz | `auth.test.ts`, HTTP kontrolü |
| Tek kullanımlık sıfırlama ve aktivasyon | 30 dakika ve 72 saat süreli, tek kullanımlık bağlantı | Kabul testi 05 |
| Rol, etkinlik ve sahiplik yetkisi | Her serviste sunucu tarafı kontrol | Kabul testleri 06, 07, 12, 14, 18; HTTP kontrolü |
| Başarısız girişte sınır | 5 hatada 15 dakika kilit; e-posta ve IP başına sınır | `auth.test.ts`, HTTP kontrolü |
| **23** SQL enjeksiyonu | Prisma; ham sorgular parametreli | HTTP kontrolü, kod taraması |
| XSS | React kaçışlaması, CSP; ham HTML yalnızca sabit tema betiğinde | HTTP kontrolü, kod taraması |
| CSRF | `Origin` kontrolü ve `SameSite=Lax` | HTTP kontrolü (yabancı kaynaktan gelen giriş isteği reddedildi) |
| IDOR/BOLA | Kaynak sahipliği serviste kontrol edilir | HTTP kontrolü: transkript, belge ve rapor uçları |
| API hız sınırı | Giriş, kayıt, sıfırlama, başvuru, dosya yükleme, paylaşım, yorum ve oy | Kabul testi 24, HTTP kontrolü |
| Güvenli hata mesajı | `toSafeError` | `errors.test.ts` |
| Denetim kaydı | `AuditLog`; organizatör ekranı ve yalnızca yöneticiye açık sistem geneli ekran (`/panel/denetim`) | Entegrasyon testleri |
| **24** Dosya kontrolü | İçerik imzası, boyut, PDF etkin içerik, zip sınırı, kota, rastgele ad | Kabul testi 19, `unit/files.test.ts` |
| Özel ve genel dosya ayrımı | Özel dosya yalnızca yetkiliye, önbelleğe alınmadan | Kabul testi 06, HTTP kontrolü |
| Oyun izolasyonu | Sunucuda çalışmaz; opak kökenli `sandbox` ve imzalı bağlantı | Kabul testi 23, HTTP kontrolü |
| Veri saklama ve silme | Oturum, bağlantı ve eski transkriptler zamanlanmış işle silinir | Oturum temizliği `delivery.test.ts`; transkript silmenin ayrı testi yok; [politika](limitations.md#veri-saklama) |
| Sentetik veri | Seed ve testler yalnızca sentetik veri üretir | `prisma/seed.ts` |

## Bulgular

| Önem | Bulgu | Durum |
|---|---|---|
| Düşük | Dışa aktarma ucuna biçimi bozuk kimlik gönderilince 422 yerine 500 dönüyordu. Yanıtta iç bilgi yoktu. | Düzeltildi, testi eklendi |
| Düşük | Oturumsuz istek, var olan özel bir dosyada 401, olmayan dosyada 404 alıyor; dosya kimliğini bilen biri varlığını anlayabilir. Kimlikler rastgele üretilir ve içerik verilmez. | Açık |
| Düşük | CSP, satır içi betiklere izin veriyor (`unsafe-inline`). Sayfalar kısmen statik üretildiği için nonce kullanılamıyor. | Açık |
| Düşük | Yönetici ve organizatör için iki adımlı giriş yok. | Açık |
| Düşük | Parça yükleme ucu, `Content-Length` başlığı olmayan bir isteğin gövdesini boyutunu denetlemeden önce okuyor. Vercel istek gövdesini kendisi sınırlar; kendi sunucuda öndeki ters vekilde gövde sınırı tanımlanmalı. | Açık |
| Düşük | Yüklenen dosyalar antivirüsten geçmiyor; yalnızca içerik denetimi yapılıyor. | Açık |

## Kapsam dışı kalanlar

- Canlı sitede demo hesaplarıyla yalnızca normal kullanım denendi ([canlı deneme](delivery.md#canlı-deneme)). Yetki aşma ve saldırı amaçlı istek yapılmadı; bunlar yerel üretim derlemesinde denendi.
- Vercel ve Neon hesaplarının ayarları incelenmedi.
- Yoğun trafik (DDoS) dayanımı ölçülmedi.

## Tekrarlama

```bash
npm test && npm audit
npx next build && npx next start      # ayrı terminalde, demo verisi yüklü veritabanıyla
node scripts/security-check.mjs http://localhost:3000 > docs/security-checks.md
```
Betik hatalı giriş de denediği için yalnızca localhost'ta çalışır.
