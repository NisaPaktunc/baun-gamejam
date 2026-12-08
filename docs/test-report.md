# Test raporu

Üretim: 2026-12-08T08:13:13.331Z · Komut: `npx vitest run`

**Sonuç:** 83/83 test geçti, 0 başarısız · 42 test grubu

Testler gerçek PostgreSQL üzerinde çalışır (CI'da `postgres:16` servisi). Yalnızca sentetik veri kullanılır.

## `tests/integration/application.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | başvuru › mükerrer başvuru engellenir (kabul testi 01) | 108 ms |
| ✅ | başvuru › başvuru süresi bitince veya karar verilince başvuru düzenlenemez | 51 ms |
| ✅ | başvuru › üniversite dışı e-posta başvuramaz | 8 ms |
| ✅ | başvuru › başkasının transkriptini kullanamaz ve okuyamaz (kabul testi 06) | 47 ms |
| ✅ | başvuru › PDF olmayan veya 10 MB üstü dosya reddedilir (kabul testi 19) | 13 ms |
| ✅ | seçim ve kabul › son kontenjan için eş zamanlı iki kabul kotayı aşmaz (kabul testi 02) | 98 ms |
| ✅ | seçim ve kabul › önceki yıl reddedilen aday tanınır ve öncelik puanı alır (kabul testi 03) | 72 ms |
| ✅ | seçim ve kabul › e-posta hatasında kabul kaydı korunur ve yeniden denenir (kabul testi 04) | 72 ms |
| ✅ | seçim ve kabul › süresi dolan davet yedekteki sıradakine geçer; katılım onayı rol verir | 122 ms |
| ✅ | seçim ve kabul › puan, kriter üst sınırını aşamaz; yetkisiz kişi puanlayamaz | 35 ms |
| ✅ | seçim ve kabul › CSV formül enjeksiyonuna karşı kaçışlanır | 35 ms |

## `tests/integration/auth.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | kayıt ve doğrulama › kayıt doğrulama e-postasını kuyruğa yazar, şifre düz saklanmaz | 174 ms |
| ✅ | kayıt ve doğrulama › doğrulanmamış e-posta ile giriş yapılamaz | 49 ms |
| ✅ | kayıt ve doğrulama › e-posta doğrulama token'ı tek kullanımlık | 28 ms |
| ✅ | giriş › doğru bilgilerle oturum açılır ve token yalnızca hash olarak saklanır | 45 ms |
| ✅ | giriş › yanlış şifre ile var olmayan kullanıcı aynı hatayı verir | 57 ms |
| ✅ | giriş › 5 hatalı denemeden sonra hesap kilitlenir | 101 ms |
| ✅ | giriş › pasif kullanıcının oturumu geçersizdir | 34 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › var olmayan e-posta için de aynı yanıt döner | 3 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › sıfırlama bağlantısı ikinci kez kullanılamaz ve eski oturumlar iptal edilir | 63 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › eş zamanlı iki aktivasyon isteğinden yalnızca biri başarılı olur | 42 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › süresi dolmuş token reddedilir | 25 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › şifre değişince zorunlu değişim bayrağı kalkar | 46 ms |

## `tests/integration/authz.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör yalnızca kendi etkinliğini yönetebilir | 15 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör başka etkinliğe rol atayamaz | 4 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör global rol atayamaz | 2 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör kendi etkinliğine jüri atar; kaldırınca yetki anında düşer (kabul testi 12) | 24 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › yalnızca yönetici hesap pasifleştirebilir ve denetim kaydı düşer | 16 ms |

## `tests/integration/community.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | duyurular › planlı duyuru zamanı gelince yalnızca hedef role ulaşır, bir kez | 29 ms |
| ✅ | medya › etkinliğe özel paylaşım dışarıdan görünmez; şikâyet eşiğinde gizlenir; moderatör geri açar | 102 ms |
| ✅ | medya › başkasının görselini paylaşamaz | 3 ms |
| ✅ | sertifika (kabul testi 22) › koşula göre üretilir, PDF oluşur, QR ile doğrulanır; iptal edilen belge geçersizdir | 300 ms |
| ✅ | bütçe ve rapor › gelir/gider ve sponsor nakdi bakiyeye yansır; yetkisiz göremez | 72 ms |
| ✅ | arşiv › yalnızca arşivlenmiş etkinlik görünür ve kişisel veri içermez | 35 ms |
| ✅ | HTML5 derleme › zip içinden dosya okunur; HTML5 olmayan sürüm servis edilmez | 24 ms |

## `tests/integration/db-constraints.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | DB kısıtları › aynı etkinliğe mükerrer başvuru reddedilir | 14 ms |
| ✅ | DB kısıtları › global rol (eventId null) iki kez atanamaz | 11 ms |
| ✅ | DB kısıtları › geçersiz GNO CHECK kısıtına takılır | 10 ms |

## `tests/integration/event.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik yaşam döngüsü › yetkisiz kullanıcı etkinlik oluşturamaz/düzenleyemez | 4 ms |
| ✅ | etkinlik yaşam döngüsü › tema olmadan yayınlanamaz; taslak herkese görünmez | 24 ms |
| ✅ | etkinlik yaşam döngüsü › hatalı takım ayarı kaydedilmez | 6 ms |
| ✅ | etkinlik yaşam döngüsü › tema sürümlenir; yeni sürüm eskisini değiştirmez ve ön izlenebilir | 35 ms |
| ✅ | etkinlik yaşam döngüsü › ayarlar kopyalanır; yeni etkinliğin teması eskisini etkilemez (kabul testi 20) | 26 ms |
| ✅ | etkinlik yaşam döngüsü › arşivlenen etkinlik değiştirilemez ve geri alınamaz | 11 ms |
| ✅ | etkinlik yaşam döngüsü › başka etkinliğin SSS kaydı silinemez (IDOR) | 10 ms |

## `tests/integration/jam.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | yaratıcı girdi ve takımlar › yetersiz programcıda takım üretilmez (kabul testi 10) | 32 ms |
| ✅ | yaratıcı girdi ve takımlar › girdiler takım kurulana kadar gizli, sonra yalnızca takım içinde görünür (gereksinim 09) | 82 ms |
| ✅ | yaratıcı girdi ve takımlar › yeniden oluşturma gerekçe ister ve geçmişe yazılır | 29 ms |
| ✅ | Game Jam › tema açıklanmadan katılımcı okuyamaz (kabul testi 11) | 11 ms |
| ✅ | Game Jam › Jam başlayınca takım oyun kaydeder, sürüm teslim eder | 51 ms |
| ✅ | Game Jam › ayrılan üye takım alanına erişemez (kabul testi 12) | 35 ms |
| ✅ | Game Jam › süre sonrası teslim engellenir (kabul testi 13) | 14 ms |
| ✅ | jüri ve oylama › hatalı ağırlıklar reddedilir (kabul testi 15) | 9 ms |
| ✅ | jüri ve oylama › gönderilen değerlendirme kilitlenir; jüri yalnızca kendi kaydını görür (kabul testi 14) | 38 ms |
| ✅ | jüri ve oylama › sonuçlar açıklanmadan görünmez | 12 ms |
| ✅ | jüri ve oylama › eş zamanlı oylar tutarlı kalır, kullanıcı başına tek oy (kabul testi 24) | 72 ms |

## `tests/integration/training.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eğitim › eğitmen atanınca etkinlik rolü alır; program değişikliği katılımcıya bildirilir | 63 ms |
| ✅ | eğitim › katılımcı soru sorar, yalnızca eğitmen cevaplar; dışarıdan biri materyal göremez | 58 ms |
| ✅ | hakediş (kabul testleri 15-18) › onaylanan süreden otomatik hesaplanır; tarife değişince onaylı hakediş korunur | 47 ms |
| ✅ | hakediş (kabul testleri 15-18) › süre düzeltmesi kayıt altına alınır; ödenmiş hakediş düzeltilemez | 43 ms |
| ✅ | hakediş (kabul testleri 15-18) › eğitmen başkasının ücretini okuyamaz | 11 ms |
| ✅ | yoklama (kabul testleri 08, 09) › QR ile yoklama alınır, mükerrer kayıt reddedilir | 36 ms |
| ✅ | yoklama (kabul testleri 08, 09) › süresi dolmuş QR reddedilir; katılımcı olmayan QR kullanamaz | 21 ms |
| ✅ | yoklama (kabul testleri 08, 09) › manuel değişiklik geçmişe yazılır; devam oranı ve uyarı hesaplanır; öğrenci yalnız kendini görür | 52 ms |

## `tests/unit/application-logic.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | computeScore › ağırlıklı ortalamayı 0-100 ölçeğinde hesaplar, hakem ortalaması alır | 1 ms |
| ✅ | computeScore › 2-3. sınıf ve önceki ret önceliği eklenir | 0 ms |
| ✅ | e-posta şablonu › HTML çıktısında değerleri kaçışlar, konuya satır sonu enjekte edilemez | 0 ms |
| ✅ | dosya politikası › içerik imzasına göre tür belirler; uzantıya güvenmez | 0 ms |
| ✅ | dosya politikası › JavaScript içeren PDF zararlı sayılır | 0 ms |
| ✅ | dosya politikası › dosya adındaki yol karakterlerini temizler | 1 ms |
| ✅ | GitHub kesintisi (kabul testi 21) › API erişilemezse null döner, hata fırlatmaz | 1 ms |

## `tests/unit/errors.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | toSafeError › AppError bilgisini korur | 3 ms |
| ✅ | toSafeError › bilinmeyen hatanın ayrıntısını sızdırmaz | 0 ms |

## `tests/unit/event-settings.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eventSettingsSchema › varsayılan ayarlar geçerli | 5 ms |
| ✅ | eventSettingsSchema › kontenjanı aşan takım kuralını reddeder | 1 ms |
| ✅ | eventSettingsSchema › 10 MB üstü transkript sınırını reddeder | 0 ms |

## `tests/unit/play.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › imzalı bağlantı doğrulanır; değiştirilmiş veya süresi geçmiş bağlantı reddedilir | 2 ms |
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › yol geçişi ve izinsiz uzantılar reddedilir | 1 ms |
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › yanıtlar opak kökenli sandbox'ta çalışır (allow-same-origin yok) | 0 ms |
| ✅ | belge seri numarası › biçimli ve benzersiz | 3 ms |

## `tests/unit/team-builder.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | buildTeams › PDF örneği: 16+8 kişi, 8 takım, her takımda 2 programcı + 1 tasarımcı | 3 ms |
| ✅ | buildTeams › yetersiz tasarımcıda takım üretmez (kabul testi 10) | 1 ms |
| ✅ | buildTeams › aynı tohum aynı sonucu, farklı tohum farklı sonucu verir; herkes tam bir kez atanır | 1 ms |
