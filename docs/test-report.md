# Test raporu

Üretim: 2026-12-24T06:43:41.642Z · Komut: `npx vitest run`

**Sonuç:** 132/132 test geçti, 0 başarısız · 69 test grubu

Testler gerçek PostgreSQL üzerinde çalışır (CI'da `postgres:16` servisi). Yalnızca sentetik veri kullanılır.

## `tests/integration/application.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | başvuru › mükerrer başvuru engellenir (kabul testi 01) | 67 ms |
| ✅ | başvuru › başvuru süresi bitince veya karar verilince başvuru düzenlenemez | 61 ms |
| ✅ | başvuru › üniversite dışı e-posta başvuramaz | 19 ms |
| ✅ | başvuru › başkasının transkriptini kullanamaz ve okuyamaz (kabul testi 06) | 50 ms |
| ✅ | başvuru › PDF olmayan veya 10 MB üstü dosya reddedilir (kabul testi 19) | 6 ms |
| ✅ | takım uyumu alanları › karakterler yalnızca açık rızayla saklanır; aynı karakter iki kez seçilemez | 35 ms |
| ✅ | girişsiz başvuru › şifresiz başvuru sahibi, transkript ve başvuru birlikte oluşur; giriş ve şifre sıfırlama kapalıdır | 71 ms |
| ✅ | girişsiz başvuru › kabul edilen girişsiz başvurana aktivasyon bağlantısı gider, şifre belirleyince giriş yapar | 73 ms |
| ✅ | girişsiz başvuru › üniversite dışı e-posta, şifreli hesabın e-postası ve eksik/geçersiz transkript reddedilir | 21 ms |
| ✅ | girişsiz başvuru › aynı öğrenci numarasıyla ikinci başvuruda kayıt da oluşmaz (tek transaction) | 31 ms |
| ✅ | seçim ve kabul › son kontenjan için eş zamanlı iki kabul kotayı aşmaz (kabul testi 02) | 50 ms |
| ✅ | seçim ve kabul › önceki yıl reddedilen aday tanınır ve öncelik puanı alır (kabul testi 03) | 47 ms |
| ✅ | seçim ve kabul › e-posta hatasında kabul kaydı korunur ve yeniden denenir (kabul testi 04) | 56 ms |
| ✅ | seçim ve kabul › süresi dolan davet yedekteki sıradakine geçer; katılım onayı rol verir | 166 ms |
| ✅ | seçim ve kabul › puan, kriter üst sınırını aşamaz; yetkisiz kişi puanlayamaz | 78 ms |
| ✅ | seçim ve kabul › CSV formül enjeksiyonuna karşı kaçışlanır | 41 ms |

## `tests/integration/auth.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | kayıt ve doğrulama › kayıt doğrulama e-postasını kuyruğa yazar, şifre düz saklanmaz | 166 ms |
| ✅ | kayıt ve doğrulama › doğrulanmamış e-posta ile giriş yapılamaz | 33 ms |
| ✅ | kayıt ve doğrulama › e-posta doğrulama token'ı tek kullanımlık | 29 ms |
| ✅ | giriş › doğru bilgilerle oturum açılır ve token yalnızca hash olarak saklanır | 54 ms |
| ✅ | giriş › yanlış şifre ile var olmayan kullanıcı aynı hatayı verir | 69 ms |
| ✅ | giriş › 5 hatalı denemeden sonra hesap kilitlenir | 100 ms |
| ✅ | giriş › pasif kullanıcının oturumu geçersizdir | 36 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › var olmayan e-posta için de aynı yanıt döner | 3 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › sıfırlama bağlantısı ikinci kez kullanılamaz ve eski oturumlar iptal edilir | 69 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › eş zamanlı iki aktivasyon isteğinden yalnızca biri başarılı olur | 43 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › süresi dolmuş token reddedilir | 34 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › şifre değişince zorunlu değişim bayrağı kalkar | 48 ms |

## `tests/integration/authz.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör yalnızca kendi etkinliğini yönetebilir | 13 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör başka etkinliğe rol atayamaz | 4 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör global rol atayamaz | 3 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör kendi etkinliğine jüri atar; kaldırınca yetki anında düşer (kabul testi 12) | 20 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › yalnızca yönetici hesap pasifleştirebilir ve denetim kaydı düşer | 18 ms |

## `tests/integration/avatar.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | avatar servisi › giriş yapmamış kullanıcı kaydedemez | 2 ms |
| ✅ | avatar servisi › yeni kullanıcı seviye 1, XP 0 | 31 ms |
| ✅ | avatar servisi › kullanıcı kendi avatarını kaydeder; istemciden gelen userId yok sayılır | 26 ms |
| ✅ | avatar servisi › tüm başlangıç karakterleri seviye 1'de kullanılabilir | 53 ms |
| ✅ | avatar servisi › seviyesi yetmeyen kilitli parça sunucuda reddedilir | 12 ms |

## `tests/integration/community.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | duyurular › planlı duyuru zamanı gelince yalnızca hedef role ulaşır, bir kez | 35 ms |
| ✅ | medya › etkinliğe özel paylaşım dışarıdan görünmez; şikâyet eşiğinde gizlenir; moderatör geri açar | 143 ms |
| ✅ | medya › başkasının görselini paylaşamaz | 2 ms |
| ✅ | sertifika (kabul testi 22) › koşula göre üretilir, PDF oluşur, QR ile doğrulanır; iptal edilen belge geçersizdir | 281 ms |
| ✅ | bütçe ve rapor › gelir/gider ve sponsor nakdi bakiyeye yansır; yetkisiz göremez | 61 ms |
| ✅ | arşiv › yalnızca arşivlenmiş etkinlik görünür ve kişisel veri içermez | 24 ms |
| ✅ | HTML5 derleme › zip içinden dosya okunur; HTML5 olmayan sürüm servis edilmez | 21 ms |

## `tests/integration/dashboard.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | katılımcı paneli › giriş yapmamış kullanıcıya veri dönmez | 7 ms |
| ✅ | katılımcı paneli › etkinliği ve avatarı olmayan kullanıcıya ilk görev karakter yaratmaktır | 62 ms |

## `tests/integration/db-constraints.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | DB kısıtları › aynı etkinliğe mükerrer başvuru reddedilir | 16 ms |
| ✅ | DB kısıtları › global rol (eventId null) iki kez atanamaz | 14 ms |
| ✅ | DB kısıtları › geçersiz GNO CHECK kısıtına takılır | 18 ms |

## `tests/integration/delivery.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | dosya erişimi › etkinliğe özel ve gizlenen galeri görseli bağlantıyla da açılmaz | 80 ms |
| ✅ | dosya erişimi › eğitim materyalini katılımcı indirir, dışarıdan biri indiremez | 69 ms |
| ✅ | dosya erişimi › depoda bulunmayan dosya sunucu hatası değil, bulunamadı döner | 11 ms |
| ✅ | oyun kaydı › takım arkadaşı görselleri kaybetmeden günceller; paket yayınlanınca herkese açılır | 117 ms |
| ✅ | ekip yönetimi › organizatör e-postayla jüri ekler: şifresiz hesap ve aktivasyon e-postası oluşur, tekrar eklenemez | 37 ms |
| ✅ | e-posta kuyruğu ve şablonlar › etkinliğin kendi şablonu kullanılır; bilinmeyen alan reddedilir; varsayılana dönülür | 19 ms |
| ✅ | e-posta kuyruğu ve şablonlar › SMTP yoksa üretimde gönderildi sayılmaz; başarısızlar panelden yeniden denenir | 13 ms |
| ✅ | belgeler ve rapor › belge metni özelleşir; uzun metin PDF'e sığar | 231 ms |
| ✅ | belgeler ve rapor › PDF rapor yalnızca yetkiliye üretilir | 87 ms |
| ✅ | yönetim ve bakım › fakülte ve bölümü yalnızca yönetici düzenler; dolu fakülte silinmez | 28 ms |
| ✅ | yönetim ve bakım › süresi onaylanmış oturumun zamanı değişmez, başlığı değişir | 19 ms |
| ✅ | yönetim ve bakım › diğer oturumlar kapanır, bu oturum açık kalır; süresi geçmiş oturum temizlenir | 18 ms |
| ✅ | yönetim ve bakım › arşivlenmiş etkinlik değiştirilemez | 8 ms |

## `tests/integration/demo-screens.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › başvuru kriterleri ağırlıklarıyla kaydedilir; mükerrer ad reddedilir | 64 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › dinamik başvuru alanı: seçim alanı seçeneksiz reddedilir, anahtar tekrarı engellenir | 26 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › organizatör ekranları yetkisiz kullanıcıya kapalı (IDOR yok) | 1 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › denetim kaydı kritik işlemleri içerir ve yıllar arası rapor organizatörün etkinlikleriyle sınırlıdır | 17 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › kamp görünümü yalnızca katılımcıya açık | 12 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › galeri akışı ziyaretçiye yalnızca herkese açık içeriği gösterir | 14 ms |

## `tests/integration/event.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik yaşam döngüsü › yetkisiz kullanıcı etkinlik oluşturamaz/düzenleyemez | 4 ms |
| ✅ | etkinlik yaşam döngüsü › tema olmadan yayınlanamaz; taslak herkese görünmez | 18 ms |
| ✅ | etkinlik yaşam döngüsü › hatalı takım ayarı kaydedilmez | 5 ms |
| ✅ | etkinlik yaşam döngüsü › tema sürümlenir; yeni sürüm eskisini değiştirmez ve ön izlenebilir | 28 ms |
| ✅ | etkinlik yaşam döngüsü › ayarlar kopyalanır; yeni etkinliğin teması eskisini etkilemez (kabul testi 20) | 28 ms |
| ✅ | etkinlik yaşam döngüsü › arşivlenen etkinlik değiştirilemez ve geri alınamaz | 8 ms |
| ✅ | etkinlik yaşam döngüsü › başka etkinliğin SSS kaydı silinemez (IDOR) | 10 ms |

## `tests/integration/jam.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | yaratıcı girdi ve takımlar › yetersiz programcıda takım üretilmez (kabul testi 10) | 48 ms |
| ✅ | yaratıcı girdi ve takımlar › girdiler takım kurulana kadar gizli, sonra yalnızca takım içinde görünür (gereksinim 09) | 63 ms |
| ✅ | yaratıcı girdi ve takımlar › yeniden oluşturma gerekçe ister ve geçmişe yazılır | 27 ms |
| ✅ | Game Jam › tema açıklanmadan katılımcı okuyamaz (kabul testi 11) | 8 ms |
| ✅ | Game Jam › Jam başlayınca takım oyun kaydeder, sürüm teslim eder | 35 ms |
| ✅ | Game Jam › ayrılan üye takım alanına erişemez (kabul testi 12) | 30 ms |
| ✅ | Game Jam › süre sonrası teslim engellenir (kabul testi 13) | 11 ms |
| ✅ | jüri ve oylama › hatalı ağırlıklar reddedilir (kabul testi 15) | 9 ms |
| ✅ | jüri ve oylama › gönderilen değerlendirme kilitlenir; jüri yalnızca kendi kaydını görür (kabul testi 14) | 38 ms |
| ✅ | jüri ve oylama › sonuçlar açıklanmadan görünmez | 7 ms |
| ✅ | jüri ve oylama › eş zamanlı oylar tutarlı kalır, kullanıcı başına tek oy (kabul testi 24) | 87 ms |

## `tests/integration/participant-ui.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | katılımcı ekran servisleri › başvuru formu bağlamı açık dönemi ve boş başvuruyu döner; ziyaretçi de görür | 35 ms |
| ✅ | katılımcı ekran servisleri › taslak etkinlik formu bulunamaz | 9 ms |
| ✅ | katılımcı ekran servisleri › galeri yalnızca yayınlanmış oyunları listeler ve filtreyi doğrular | 19 ms |
| ✅ | katılımcı ekran servisleri › takımı olmayan kullanıcının aktif takımı yoktur | 5 ms |

## `tests/integration/storage.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | veritabanı depolama sürücüsü › yazar, okur, üzerine yazmaz ve siler | 168 ms |

## `tests/integration/training.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eğitim › eğitmen atanınca etkinlik rolü alır; program değişikliği katılımcıya bildirilir | 56 ms |
| ✅ | eğitim › katılımcı soru sorar, yalnızca eğitmen cevaplar; dışarıdan biri materyal göremez | 70 ms |
| ✅ | hakediş (kabul testleri 15-18) › onaylanan süreden otomatik hesaplanır; tarife değişince onaylı hakediş korunur | 46 ms |
| ✅ | hakediş (kabul testleri 15-18) › süre düzeltmesi kayıt altına alınır; ödenmiş hakediş düzeltilemez | 35 ms |
| ✅ | hakediş (kabul testleri 15-18) › eğitmen başkasının ücretini okuyamaz | 11 ms |
| ✅ | yoklama (kabul testleri 08, 09) › QR ile yoklama alınır, mükerrer kayıt reddedilir | 31 ms |
| ✅ | yoklama (kabul testleri 08, 09) › süresi dolmuş QR reddedilir; katılımcı olmayan QR kullanamaz | 17 ms |
| ✅ | yoklama (kabul testleri 08, 09) › manuel değişiklik geçmişe yazılır; devam oranı ve uyarı hesaplanır; öğrenci yalnız kendini görür | 44 ms |

## `tests/unit/application-logic.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | computeScore › ağırlıklı ortalamayı 0-100 ölçeğinde hesaplar, hakem ortalaması alır | 2 ms |
| ✅ | computeScore › 2-3. sınıf ve önceki ret önceliği eklenir | 0 ms |
| ✅ | e-posta şablonu › HTML çıktısında değerleri kaçışlar, konuya satır sonu enjekte edilemez | 1 ms |
| ✅ | dosya politikası › içerik imzasına göre tür belirler; uzantıya güvenmez | 0 ms |
| ✅ | dosya politikası › JavaScript içeren PDF zararlı sayılır | 0 ms |
| ✅ | dosya politikası › dosya adındaki yol karakterlerini temizler | 1 ms |
| ✅ | GitHub kesintisi (kabul testi 21) › API erişilemezse null döner, hata fırlatmaz | 1 ms |

## `tests/unit/avatar.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | avatar › seviye ve unvan eşiklerden hesaplanır | 5 ms |
| ✅ | avatar › her parça çizilir ve ızgara dışına taşmaz | 189 ms |
| ✅ | avatar › renk yardımcısı sınırda kalır | 0 ms |
| ✅ | avatar › şema bilinmeyen parça, serbest ten rengi ve zararlı isim kabul etmez | 3 ms |

## `tests/unit/errors.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | toSafeError › AppError bilgisini korur | 2 ms |
| ✅ | toSafeError › bilinmeyen hatanın ayrıntısını sızdırmaz | 0 ms |

## `tests/unit/event-settings.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eventSettingsSchema › varsayılan ayarlar geçerli | 7 ms |
| ✅ | eventSettingsSchema › kontenjanı aşan takım kuralını reddeder | 1 ms |
| ✅ | eventSettingsSchema › 10 MB üstü transkript sınırını reddeder | 0 ms |

## `tests/unit/files.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | PDF güvenlik taraması › sıradan belgelerdeki açılış sayfası ve rastgele sıkıştırılmış baytlar engellenmez | 2 ms |
| ✅ | PDF güvenlik taraması › gizlenmiş ad ve sıkıştırılmış nesne akışındaki JavaScript yakalanır | 7 ms |
| ✅ | görsel ve video › görsel küçültülür, WebP'ye çevrilir ve EXIF (konum) bilgisi atılır | 175 ms |
| ✅ | görsel ve video › mp4 ve webm imzaları tanınır | 0 ms |
| ✅ | HTML5 paketi › index.html kökte veya tek klasörde olmalı; bozuk zip reddedilir | 5 ms |
| ✅ | HTML5 paketi › hatalı kodlanmış yol sunucu hatası değil, bulunamadı üretir | 0 ms |
| ✅ | e-posta şablonları › varsayılan metinler yalnızca tanımlı alanları kullanır ve hepsi dolar | 1 ms |

## `tests/unit/play.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › imzalı bağlantı doğrulanır; değiştirilmiş veya süresi geçmiş bağlantı reddedilir | 2 ms |
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › yol geçişi ve izinsiz uzantılar reddedilir | 1 ms |
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › yanıtlar opak kökenli sandbox'ta çalışır (allow-same-origin yok) | 0 ms |
| ✅ | belge seri numarası › biçimli ve benzersiz | 7 ms |

## `tests/unit/team-builder.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | buildTeams › PDF örneği: 16+8 kişi, 8 takım, her takımda 2 programcı + 1 tasarımcı | 35 ms |
| ✅ | buildTeams › yetersiz tasarımcıda takım üretmez (kabul testi 10) | 1 ms |
| ✅ | buildTeams › aynı tohum aynı sonucu, farklı tohum farklı sonucu verir; herkes tam bir kez atanır | 21 ms |
| ✅ | uyumlu takım önerisi › 'ikisi de olur' diyen yazılımcı eksik tasarımcı yerine geçer | 4 ms |
| ✅ | uyumlu takım önerisi › iki Öncü ayrı takımlara, seviyeler dengeli dağıtılır; her takıma açıklama üretilir | 16 ms |
