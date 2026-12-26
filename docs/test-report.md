# Test raporu

Testler gerçek PostgreSQL üzerinde çalışır (CI'da `postgres:16` servisi). Yalnızca sentetik veri kullanılır.

| Tür | Komut | Çalıştırma | Geçen | Başarısız |
|---|---|---|---|---|
| Birim ve entegrasyon | `npx vitest run` | 2026-12-26T18:38:15.688Z | 146/146 | 0 |
| Uçtan uca (tarayıcı, üretim derlemesi) | `npx playwright test` | 2026-12-26T18:38:15.870Z | 15/15 | 0 |

Kabul testlerinin karşılığı: [kabul testleri](acceptance-tests.md). Güvenlik: [güvenlik raporu](security-report.md). Yük ölçümü: [performans](performance.md).

## `tests/integration/application.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | başvuru › mükerrer başvuru engellenir (kabul testi 01) | 122 ms |
| ✅ | başvuru › aynı kişinin eş zamanlı 5 başvurusundan yalnızca biri kaydedilir | 91 ms |
| ✅ | başvuru › başvuru süresi bitince veya karar verilince başvuru düzenlenemez | 52 ms |
| ✅ | başvuru › üniversite dışı e-posta başvuramaz | 10 ms |
| ✅ | başvuru › başkasının transkriptini kullanamaz ve okuyamaz (kabul testi 06) | 65 ms |
| ✅ | başvuru › PDF olmayan veya 10 MB üstü dosya reddedilir (kabul testi 19) | 8 ms |
| ✅ | takım uyumu alanları › karakterler yalnızca açık rızayla saklanır; aynı karakter iki kez seçilemez | 98 ms |
| ✅ | girişsiz başvuru › şifresiz başvuru sahibi, transkript ve başvuru birlikte oluşur; giriş ve şifre sıfırlama kapalıdır | 150 ms |
| ✅ | girişsiz başvuru › kabul edilen girişsiz başvurana aktivasyon bağlantısı gider, şifre belirleyince giriş yapar | 328 ms |
| ✅ | girişsiz başvuru › üniversite dışı e-posta, şifreli hesabın e-postası ve eksik/geçersiz transkript reddedilir | 32 ms |
| ✅ | girişsiz başvuru › aynı öğrenci numarasıyla ikinci başvuruda kayıt da oluşmaz (tek transaction) | 108 ms |
| ✅ | başvuru takip bağlantısı › e-postadaki kişisel bağlantı durumu gösterir ve süre içinde güncelletir | 89 ms |
| ✅ | başvuru takip bağlantısı › başka başvurunun kimliğiyle kurulan veya bozuk bağlantı reddedilir | 42 ms |
| ✅ | başvuru takip bağlantısı › süre bitince, karar verilince veya hesap açılınca bağlantı kişisel veri döndürmez ve düzenletmez | 121 ms |
| ✅ | başvuru takip bağlantısı › yedeğe kalan herkese bir kez e-posta gider; seçim yeniden kesinleştirilince tekrarlanmaz | 98 ms |
| ✅ | seçim ve kabul › son kontenjan için eş zamanlı iki kabul kotayı aşmaz (kabul testi 02) | 71 ms |
| ✅ | seçim ve kabul › önceki yıl reddedilen aday tanınır ve öncelik puanı alır (kabul testi 03) | 56 ms |
| ✅ | seçim ve kabul › e-posta hatasında kabul kaydı korunur ve yeniden denenir (kabul testi 04) | 68 ms |
| ✅ | seçim ve kabul › süresi dolan davet yedekteki sıradakine geçer; katılım onayı rol verir | 182 ms |
| ✅ | seçim ve kabul › puan, kriter üst sınırını aşamaz; yetkisiz kişi puanlayamaz | 86 ms |
| ✅ | seçim ve kabul › CSV formül enjeksiyonuna karşı kaçışlanır | 49 ms |

## `tests/integration/auth.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | kayıt ve doğrulama › kayıt doğrulama e-postasını kuyruğa yazar, şifre düz saklanmaz | 332 ms |
| ✅ | kayıt ve doğrulama › doğrulanmamış e-posta ile giriş yapılamaz | 39 ms |
| ✅ | kayıt ve doğrulama › e-posta doğrulama token'ı tek kullanımlık | 30 ms |
| ✅ | giriş › doğru bilgilerle oturum açılır ve token yalnızca hash olarak saklanır | 55 ms |
| ✅ | giriş › yanlış şifre ile var olmayan kullanıcı aynı hatayı verir | 134 ms |
| ✅ | giriş › 5 hatalı denemeden sonra hesap kilitlenir | 215 ms |
| ✅ | giriş › pasif kullanıcının oturumu geçersizdir | 58 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › var olmayan e-posta için de aynı yanıt döner | 10 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › sıfırlama bağlantısı ikinci kez kullanılamaz ve eski oturumlar iptal edilir | 109 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › eş zamanlı iki aktivasyon isteğinden yalnızca biri başarılı olur | 90 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › süresi dolmuş token reddedilir | 110 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › şifre değişince zorunlu değişim bayrağı kalkar | 64 ms |

## `tests/integration/authz.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör yalnızca kendi etkinliğini yönetebilir | 37 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör başka etkinliğe rol atayamaz | 8 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör global rol atayamaz | 15 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör kendi etkinliğine jüri atar; kaldırınca yetki anında düşer (kabul testi 12) | 51 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › yalnızca yönetici hesap pasifleştirebilir ve denetim kaydı düşer | 34 ms |

## `tests/integration/avatar.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | avatar servisi › giriş yapmamış kullanıcı kaydedemez | 3 ms |
| ✅ | avatar servisi › yeni kullanıcı seviye 1, XP 0 | 57 ms |
| ✅ | avatar servisi › kullanıcı kendi avatarını kaydeder; istemciden gelen userId yok sayılır | 60 ms |
| ✅ | avatar servisi › tüm başlangıç karakterleri seviye 1'de kullanılabilir | 104 ms |
| ✅ | avatar servisi › seviyesi yetmeyen kilitli parça sunucuda reddedilir | 9 ms |

## `tests/integration/community.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | duyurular › planlı duyuru zamanı gelince yalnızca hedef role ulaşır, bir kez | 25 ms |
| ✅ | medya › etkinliğe özel paylaşım dışarıdan görünmez; şikâyet eşiğinde gizlenir; moderatör geri açar | 169 ms |
| ✅ | medya › başkasının görselini paylaşamaz | 3 ms |
| ✅ | sertifika (kabul testi 22) › koşula göre üretilir, PDF oluşur, QR ile doğrulanır; iptal edilen belge geçersizdir | 347 ms |
| ✅ | bütçe ve rapor › gelir/gider ve sponsor nakdi bakiyeye yansır; yetkisiz göremez | 107 ms |
| ✅ | arşiv › yalnızca arşivlenmiş etkinlik görünür ve kişisel veri içermez | 51 ms |
| ✅ | HTML5 derleme › zip içinden dosya okunur; HTML5 olmayan sürüm servis edilmez | 32 ms |

## `tests/integration/dashboard.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | katılımcı paneli › giriş yapmamış kullanıcıya veri dönmez | 3 ms |
| ✅ | katılımcı paneli › etkinliği ve avatarı olmayan kullanıcıya sıradaki iş başvurmaktır; karakter isteğe bağlı kalır | 86 ms |

## `tests/integration/db-constraints.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | DB kısıtları › aynı etkinliğe mükerrer başvuru reddedilir | 14 ms |
| ✅ | DB kısıtları › global rol (eventId null) iki kez atanamaz | 12 ms |
| ✅ | DB kısıtları › geçersiz GNO CHECK kısıtına takılır | 11 ms |

## `tests/integration/delivery.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | dosya erişimi › etkinliğe özel ve gizlenen galeri görseli bağlantıyla da açılmaz | 112 ms |
| ✅ | dosya erişimi › eğitim materyalini katılımcı indirir, dışarıdan biri indiremez | 99 ms |
| ✅ | dosya erişimi › depoda bulunmayan dosya sunucu hatası değil, bulunamadı döner | 11 ms |
| ✅ | oyun kaydı › takım arkadaşı görselleri kaybetmeden günceller; paket yayınlanınca herkese açılır | 192 ms |
| ✅ | ekip yönetimi › organizatör e-postayla jüri ekler: şifresiz hesap ve aktivasyon e-postası oluşur, tekrar eklenemez | 85 ms |
| ✅ | e-posta kuyruğu ve şablonlar › etkinliğin kendi şablonu kullanılır; bilinmeyen alan reddedilir; varsayılana dönülür | 58 ms |
| ✅ | e-posta kuyruğu ve şablonlar › SMTP yoksa üretimde gönderildi sayılmaz; başarısızlar panelden yeniden denenir | 21 ms |
| ✅ | belgeler ve rapor › belge metni özelleşir; uzun metin PDF'e sığar | 391 ms |
| ✅ | belgeler ve rapor › PDF rapor yalnızca yetkiliye üretilir | 124 ms |
| ✅ | yönetim ve bakım › fakülte ve bölümü yalnızca yönetici düzenler; dolu fakülte silinmez | 60 ms |
| ✅ | yönetim ve bakım › süresi onaylanmış oturumun zamanı değişmez, başlığı değişir | 16 ms |
| ✅ | yönetim ve bakım › diğer oturumlar kapanır, bu oturum açık kalır; süresi geçmiş oturum temizlenir | 20 ms |
| ✅ | yönetim ve bakım › arşivlenmiş etkinlik değiştirilemez | 9 ms |

## `tests/integration/demo-screens.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › başvuru kriterleri ağırlıklarıyla kaydedilir; mükerrer ad reddedilir | 81 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › dinamik başvuru alanı: seçim alanı seçeneksiz reddedilir, anahtar tekrarı engellenir | 12 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › organizatör ekranları yetkisiz kullanıcıya kapalı (IDOR yok) | 1 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › denetim kaydı kritik işlemleri içerir ve yıllar arası rapor organizatörün etkinlikleriyle sınırlıdır | 9 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › kamp görünümü yalnızca katılımcıya açık | 9 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › galeri akışı ziyaretçiye yalnızca herkese açık içeriği gösterir | 19 ms |

## `tests/integration/event.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik yaşam döngüsü › yetkisiz kullanıcı etkinlik oluşturamaz/düzenleyemez | 3 ms |
| ✅ | etkinlik yaşam döngüsü › tema olmadan yayınlanamaz; taslak herkese görünmez | 35 ms |
| ✅ | etkinlik yaşam döngüsü › hatalı takım ayarı kaydedilmez | 10 ms |
| ✅ | etkinlik yaşam döngüsü › tema sürümlenir; yeni sürüm eskisini değiştirmez ve ön izlenebilir | 68 ms |
| ✅ | etkinlik yaşam döngüsü › ayarlar kopyalanır; yeni etkinliğin teması eskisini etkilemez (kabul testi 20) | 105 ms |
| ✅ | etkinlik yaşam döngüsü › arşivlenen etkinlik değiştirilemez ve geri alınamaz | 29 ms |
| ✅ | etkinlik yaşam döngüsü › başka etkinliğin SSS kaydı silinemez (IDOR) | 62 ms |

## `tests/integration/jam.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | yaratıcı girdi ve takımlar › yetersiz programcıda takım üretilmez (kabul testi 10) | 39 ms |
| ✅ | yaratıcı girdi ve takımlar › girdiler takım kurulana kadar gizli, sonra yalnızca takım içinde görünür (gereksinim 09) | 76 ms |
| ✅ | yaratıcı girdi ve takımlar › yeniden oluşturma gerekçe ister ve geçmişe yazılır | 36 ms |
| ✅ | Game Jam › tema açıklanmadan katılımcı okuyamaz (kabul testi 11) | 8 ms |
| ✅ | Game Jam › Jam başlayınca takım oyun kaydeder, sürüm teslim eder | 42 ms |
| ✅ | Game Jam › eş zamanlı teslimlerde sürüm numaraları çakışmaz ve atlamaz | 39 ms |
| ✅ | Game Jam › ayrılan üye takım alanına erişemez (kabul testi 12) | 43 ms |
| ✅ | Game Jam › süre sonrası teslim engellenir (kabul testi 13) | 8 ms |
| ✅ | jüri ve oylama › hatalı ağırlıklar reddedilir (kabul testi 15) | 8 ms |
| ✅ | jüri ve oylama › gönderilen değerlendirme kilitlenir; jüri yalnızca kendi kaydını görür (kabul testi 14) | 43 ms |
| ✅ | jüri ve oylama › sonuçlar açıklanmadan görünmez | 10 ms |
| ✅ | jüri ve oylama › eş zamanlı oylar tutarlı kalır, kullanıcı başına tek oy (kabul testi 24) | 103 ms |

## `tests/integration/participant-ui.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | katılımcı ekran servisleri › başvuru formu bağlamı açık dönemi ve boş başvuruyu döner; ziyaretçi de görür | 31 ms |
| ✅ | katılımcı ekran servisleri › taslak etkinlik formu bulunamaz | 9 ms |
| ✅ | katılımcı ekran servisleri › galeri yalnızca yayınlanmış oyunları listeler ve filtreyi doğrular | 14 ms |
| ✅ | katılımcı ekran servisleri › takımı olmayan kullanıcının aktif takımı yoktur | 6 ms |

## `tests/integration/storage.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | veritabanı depolama sürücüsü › yazar, okur, üzerine yazmaz ve siler | 306 ms |

## `tests/integration/training.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eğitim › eğitmen atanınca etkinlik rolü alır; program değişikliği katılımcıya bildirilir | 48 ms |
| ✅ | eğitim › katılımcı soru sorar, yalnızca eğitmen cevaplar; dışarıdan biri materyal göremez | 152 ms |
| ✅ | hakediş (kabul testleri 15-18) › onaylanan süreden otomatik hesaplanır; tarife değişince onaylı hakediş korunur | 115 ms |
| ✅ | hakediş (kabul testleri 15-18) › süre düzeltmesi kayıt altına alınır; ödenmiş hakediş düzeltilemez | 50 ms |
| ✅ | hakediş (kabul testleri 15-18) › eğitmen başkasının ücretini okuyamaz | 12 ms |
| ✅ | yoklama (kabul testleri 08, 09) › QR ile yoklama alınır, mükerrer kayıt reddedilir | 60 ms |
| ✅ | yoklama (kabul testleri 08, 09) › süresi dolmuş QR reddedilir; katılımcı olmayan QR kullanamaz | 22 ms |
| ✅ | yoklama (kabul testleri 08, 09) › manuel değişiklik geçmişe yazılır; devam oranı ve uyarı hesaplanır; öğrenci yalnız kendini görür | 67 ms |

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

## `tests/unit/avatar.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | avatar › seviye ve unvan eşiklerden hesaplanır | 3 ms |
| ✅ | avatar › her parça çizilir ve ızgara dışına taşmaz | 209 ms |
| ✅ | avatar › renk yardımcısı sınırda kalır | 1 ms |
| ✅ | avatar › şema bilinmeyen parça, serbest ten rengi ve zararlı isim kabul etmez | 7 ms |

## `tests/unit/errors.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | toSafeError › AppError bilgisini korur | 5 ms |
| ✅ | toSafeError › bilinmeyen hatanın ayrıntısını sızdırmaz | 1 ms |
| ✅ | toSafeError › doğrulama hatası sunucu hatası sayılmaz ve ayrıntı sızdırmaz | 2 ms |

## `tests/unit/event-settings.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eventSettingsSchema › varsayılan ayarlar geçerli | 5 ms |
| ✅ | eventSettingsSchema › kontenjanı aşan takım kuralını reddeder | 1 ms |
| ✅ | eventSettingsSchema › 10 MB üstü transkript sınırını reddeder | 1 ms |

## `tests/unit/files.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | PDF güvenlik taraması › sıradan belgelerdeki açılış sayfası ve rastgele sıkıştırılmış baytlar engellenmez | 2 ms |
| ✅ | PDF güvenlik taraması › gizlenmiş ad ve sıkıştırılmış nesne akışındaki JavaScript yakalanır | 7 ms |
| ✅ | görsel ve video › görsel küçültülür, WebP'ye çevrilir ve EXIF (konum) bilgisi atılır | 189 ms |
| ✅ | görsel ve video › mp4 ve webm imzaları tanınır | 1 ms |
| ✅ | HTML5 paketi › index.html kökte veya tek klasörde olmalı; bozuk zip reddedilir | 4 ms |
| ✅ | HTML5 paketi › hatalı kodlanmış yol sunucu hatası değil, bulunamadı üretir | 0 ms |
| ✅ | e-posta şablonları › varsayılan metinler yalnızca tanımlı alanları kullanır ve hepsi dolar | 1 ms |

## `tests/unit/nav.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | menü › []: telefona sığan en fazla 4 ana öğe, tekrar yok | 2 ms |
| ✅ | menü › ["APPLICANT"]: telefona sığan en fazla 4 ana öğe, tekrar yok | 0 ms |
| ✅ | menü › ["PARTICIPANT","APPLICANT"]: telefona sığan en fazla 4 ana öğe, tekrar yok | 0 ms |
| ✅ | menü › ["ORGANIZER"]: telefona sığan en fazla 4 ana öğe, tekrar yok | 0 ms |
| ✅ | menü › ["INSTRUCTOR","JURY","ORGANIZER","SYSTEM_ADMIN","PARTICIPANT"]: telefona sığan en fazla 4 ana öğe, tekrar yok | 0 ms |
| ✅ | menü › çok rollü kişide öne sığmayan sayfalar kaybolmaz | 1 ms |
| ✅ | menü › okunmamış bildirim sayısı menüye taşınır | 0 ms |

## `tests/unit/play.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › imzalı bağlantı doğrulanır; değiştirilmiş veya süresi geçmiş bağlantı reddedilir | 2 ms |
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › yol geçişi ve izinsiz uzantılar reddedilir | 1 ms |
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › yanıtlar opak kökenli sandbox'ta çalışır (allow-same-origin yok) | 0 ms |
| ✅ | belge seri numarası › biçimli ve benzersiz | 2 ms |

## `tests/unit/team-builder.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | buildTeams › PDF örneği: 16+8 kişi, 8 takım, her takımda 2 programcı + 1 tasarımcı | 99 ms |
| ✅ | buildTeams › yetersiz tasarımcıda takım üretmez (kabul testi 10) | 1 ms |
| ✅ | buildTeams › aynı tohum aynı sonucu, farklı tohum farklı sonucu verir; herkes tam bir kez atanır | 41 ms |
| ✅ | uyumlu takım önerisi › 'ikisi de olur' diyen yazılımcı eksik tasarımcı yerine geçer | 8 ms |
| ✅ | uyumlu takım önerisi › iki Öncü ayrı takımlara, seviyeler dengeli dağıtılır; her takıma açıklama üretilir | 50 ms |

## `tests/e2e/flows.spec.ts`

| Durum | Akış | Süre |
|---|---|---|
| ✅ | ziyaretçi: etkinlik, galeri ve belge doğrulama | 2.3 sn |
| ✅ | ziyaretçi: girişsiz başvuru ana sayfadan tamamlanır | 3.3 sn |
| ✅ | başvuru → organizatör kabulü → katılım onayı | 4.5 sn |
| ✅ | katılımcı: karakter yaratır, panelde ve takımda görür, görev ekler | 3.2 sn |
| ✅ | eğitmen manuel yoklama alır; jüri taslak kaydeder | 4.0 sn |
| ✅ | yetki: katılımcı yönetim ve kullanıcı ekranlarını göremez | 1.1 sn |
| ✅ | QR yoklama uçtan uca: eğitmen kod üretir, katılımcı girişten sonra yoklamaya döner, ikinci okutma reddedilir | 3.0 sn |
| ✅ | organizatör: tema sürümü, oyun yayını ve medya moderasyonu ekranları çalışır | 6.7 sn |
| ✅ | katılımcı: kamp sayfasında soru sorar, galeride yorum yapar | 3.7 sn |
| ✅ | ziyaretçi: HTML5 oyun sandbox içinde gerçekten çalışır | 0.8 sn |
| ✅ | başvuru: doğrulama hatasında yazılanlar kaybolmaz | 0.7 sn |
| ✅ | organizatör: ekip daveti, oturum düzenleme, e-posta şablonu ve PDF rapor | 3.7 sn |
| ✅ | yönetici: fakülte ve bölüm ekler | 1.2 sn |
| ✅ | telefon: katılımcının menüsü ekrana sığar, Diğer'den her yere ulaşılır | 1.6 sn |
| ✅ | organizatör: kapalı ayar bölümündeki hatalı alan açılır, düzeltilince kaydedilir | 1.6 sn |
