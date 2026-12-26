# Tehdit analizi

Yöntem: varlıklar → güven sınırları → STRIDE tehditleri → kontroller → doğrulayan test. Referans: OWASP ASVS ve OWASP Cheat Sheet Series. Kontrollerin sonuçları: [güvenlik raporu](security-report.md).

## Varlıklar

| Varlık | Hassasiyet |
|---|---|
| Öğrenci no, telefon, e-posta, GNO, transkript | Yüksek (kişisel veri) |
| Eğitmen ücret/hakediş bilgisi | Yüksek |
| Jüri puanları (açıklanmadan önce), Jam teması (açıklanmadan önce) | Yüksek (bütünlük/gizlilik) |
| Oturum ve tek kullanımlık token'lar | Kritik |
| Sertifikalar | Bütünlük (sahtecilik) |

## Güven sınırları

1. Tarayıcı ↔ uygulama (HTTPS, server action, route handler)
2. Uygulama ↔ PostgreSQL / dosya deposu
3. Uygulama ↔ harici servisler (SMTP, GitHub API)
4. Ana uygulama ↔ kullanıcı yüklediği HTML5 oyun kodu (güvenilmez)

## STRIDE

| Tehdit | Örnek | Kontrol | Test |
|---|---|---|---|
| **S**poofing | Parola tahmini, kimlik bilgisi doldurma | Argon2id; IP + e-posta hız sınırı; 5 hatada 15 dk kilit; kullanıcı varlığını sızdırmayan aynı hata + sabit maliyetli doğrulama | `auth.test.ts` |
| S | Çalınan/yeniden kullanılan sıfırlama bağlantısı | 256-bit rastgele, yalnız SHA-256 özeti saklanır, 30 dk süre, atomik tek kullanım, yenisi eskisini iptal eder | Kabul 05 |
| S | Oturum çalma | `__Host-` httpOnly, Secure, SameSite=Lax çerez; boşta kalma + mutlak süre; şifre değişiminde tüm oturumlar iptal | `auth.test.ts` |
| **T**ampering | Başkasının jüri puanını değiştirme | Kayıt anahtarı `(gameId, juryId=oturum)`; gönderilen değerlendirme koşullu kilit | Kabul 14 |
| T | Son tarih sonrası teslim | Sunucu saatine göre kontrol; yalnız organizatör (denetim kaydıyla) | Kabul 13 |
| T | Onaylı hakedişin tarife değişikliğiyle bozulması | `rateSnapshot`; düzeltmeler `PayoutAdjustment` ile | Kabul 16–17 |
| T | Sahte sertifika | Tahmin edilemez seri no + QR doğrulama sayfası; iptal edilen geçersiz | Kabul 22 |
| **R**epudiation | "Bu kararı ben vermedim" | `AuditLog`: aktör, etkinlik, işlem, hedef, IP; gerekçeli manuel kararlar | Testlerde denetim kaydı kontrolü |
| **I**nformation disclosure | IDOR/BOLA ile transkript, ücret, başvuru okuma | Her servis kaynak sahipliği + etkinlik yetkisi kontrol eder; yetkisiz isteğe `NOT_FOUND` | Kabul 06, 07, 18 |
| I | Jam temasının erken okunması | Açıklama öncesi sorgu tema alanını hiç seçmez | Kabul 11 |
| I | Arşivde kişisel veri | Arşiv sorgusu yalnız ad-soyad/rol seçer (açık seçim listesi) | `community.test.ts` |
| I | Hata mesajında iç bilgi | `toSafeError`; loglarda kişisel veri yok | `errors.test.ts` |
| **D**oS | Toplu başvuru/oy/yorum | DB tabanlı hız sınırı; sayfalama ve üst sınırlar; dosya boyutu ve kullanıcı kotası | `jam.test.ts` (oy), [güvenlik kontrolleri](security-checks.md) (giriş) |
| D | Geçici yüklemelerle veritabanını doldurma | Kullanıcı ve IP başına hız sınırı; bekleyen toplam 200 MB; bir saatlik ömür; ziyaretçiye 10 MB | `upload.test.ts` |
| **E**levation of privilege | Organizatörün başka etkinlikte işlem yapması | Rol atamaları etkinlik kapsamlı; `can(p, perm, eventId)` | Kabul 07 |
| E | Ayrılan üyenin erişiminin sürmesi | Takım alanı yetkisi üyelikten türetilir; rol kaldırılır | Kabul 12 |
| E | Yüklenen HTML5 oyunun oturuma erişmesi | Oyun sunucuda çalışmaz; `CSP: sandbox allow-scripts` (allow-same-origin yok → opak köken); imzalı kısa ömürlü bağlantı; `GAME_ORIGIN` ile ayrı alan adı | Kabul 23 |

## OWASP Top 10 eşlemesi

| Risk | Kontrol |
|---|---|
| A01 Erişim kontrolü | Sunucu tarafı yetki matrisi + kaynak sahipliği ([yetki matrisi](authorization-matrix.md)) |
| A02 Kriptografi | Argon2id, SHA-256 token özetleri, HMAC imzalı oynatma ve başvuru takip bağlantıları, HSTS |
| A03 Enjeksiyon | Prisma parametreli sorgular; ham SQL yalnızca tagged template; React otomatik kaçışlama; e-posta HTML kaçışlama ve başlık enjeksiyonu engeli; CSV formül enjeksiyonu kaçışlama |
| A04 Güvensiz tasarım | Outbox, koşullu güncellemeler, durum makineleri |
| A05 Yanlış yapılandırma | İçerik güvenliği politikası (CSP) ve güvenlik başlıkları (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS), `poweredByHeader: false` |
| A06 Bileşenler | CI'da `npm audit --audit-level=high`; bilinen açık override ile kapatıldı |
| A07 Kimlik doğrulama | Hız sınırı, kilit, oturum iptali, e-posta doğrulama |
| A08 Bütünlük | Sertifika doğrulama, sürümlü teslim, denetim kaydı |
| A09 Loglama | `AuditLog`, kişisel veri içermez |
| A10 SSRF | Sunucu yalnızca sabit `api.github.com` adresine, doğrulanmış kullanıcı adıyla istek atar |

## CSRF

Server action'lar yalnızca POST ile çağrılır ve Next.js `Origin` ↔ `Host` eşleşmesini zorunlu kılar; oturum çerezi `SameSite=Lax`. Parçalı yükleme uçları (`/api/uploads`) oturumu yalnızca bu çerezden tanır, bu yüzden başka siteden gelen istek kullanıcı adına çalışmaz. Durum değiştiren GET uç noktası yoktur (`/api/cron` Bearer anahtarı ister).

## Dosya güvenliği

İçerik imzası (magic bytes) ile tür doğrulama, uzantıya güvenilmez; JavaScript, program başlatma veya gömülü dosya içeren PDF reddi (gizlenmiş ad ve sıkıştırılmış nesneler dahil); görseller yeniden kodlanır (EXIF/konum silinir); zip açılmış boyut ve dosya sayısı sınırı; boyut ve kullanıcı kotası; rastgele depolama anahtarı ve path traversal koruması; özel dosyalar `attachment` + `CSP: sandbox` ile ve yalnızca yetkiliye.

## Kişisel veri

Geliştirme ve testlerde yalnızca sentetik veri. Saklama/silme politikası: [sınırlılıklar ve politikalar](limitations.md#veri-saklama).
