# Test raporu

Testler gerçek PostgreSQL üzerinde çalışır (CI'da `postgres:16` servisi). Yalnızca sentetik veri kullanılır.

| Tür | Komut | Çalıştırma | Geçen | Başarısız |
|---|---|---|---|---|
| Birim ve entegrasyon | `npx vitest run` | 2026-12-26T19:07:30.898Z | 153/153 | 0 |
| Uçtan uca (tarayıcı, üretim derlemesi) | `npx playwright test` | 2026-12-26T19:07:31.019Z | 15/15 | 0 |

Kabul testlerinin karşılığı: [kabul testleri](acceptance-tests.md). Güvenlik: [güvenlik raporu](security-report.md). Yük ölçümü: [performans](performance.md).

## `tests/integration/application.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | başvuru › mükerrer başvuru engellenir (kabul testi 01) | 240 ms |
| ✅ | başvuru › aynı kişinin eş zamanlı 5 başvurusundan yalnızca biri kaydedilir | 131 ms |
| ✅ | başvuru › başvuru süresi bitince veya karar verilince başvuru düzenlenemez | 96 ms |
| ✅ | başvuru › üniversite dışı e-posta başvuramaz | 27 ms |
| ✅ | başvuru › başkasının transkriptini kullanamaz ve okuyamaz (kabul testi 06) | 107 ms |
| ✅ | başvuru › PDF olmayan veya 10 MB üstü dosya reddedilir (kabul testi 19) | 6 ms |
| ✅ | takım uyumu alanları › karakterler yalnızca açık rızayla saklanır; aynı karakter iki kez seçilemez | 40 ms |
| ✅ | girişsiz başvuru › şifresiz başvuru sahibi, transkript ve başvuru birlikte oluşur; giriş ve şifre sıfırlama kapalıdır | 152 ms |
| ✅ | girişsiz başvuru › kabul edilen girişsiz başvurana aktivasyon bağlantısı gider, şifre belirleyince giriş yapar | 120 ms |
| ✅ | girişsiz başvuru › üniversite dışı e-posta, şifreli hesabın e-postası ve eksik/geçersiz transkript reddedilir | 26 ms |
| ✅ | girişsiz başvuru › aynı öğrenci numarasıyla ikinci başvuruda kayıt da oluşmaz (tek transaction) | 39 ms |
| ✅ | başvuru takip bağlantısı › e-postadaki kişisel bağlantı durumu gösterir ve süre içinde güncelletir | 67 ms |
| ✅ | başvuru takip bağlantısı › başka başvurunun kimliğiyle kurulan veya bozuk bağlantı reddedilir | 44 ms |
| ✅ | başvuru takip bağlantısı › süre bitince, karar verilince veya hesap açılınca bağlantı kişisel veri döndürmez ve düzenletmez | 96 ms |
| ✅ | başvuru takip bağlantısı › yedeğe kalan herkese bir kez e-posta gider; seçim yeniden kesinleştirilince tekrarlanmaz | 113 ms |
| ✅ | seçim ve kabul › son kontenjan için eş zamanlı iki kabul kotayı aşmaz (kabul testi 02) | 76 ms |
| ✅ | seçim ve kabul › önceki yıl reddedilen aday tanınır ve öncelik puanı alır (kabul testi 03) | 56 ms |
| ✅ | seçim ve kabul › e-posta hatasında kabul kaydı korunur ve yeniden denenir (kabul testi 04) | 54 ms |
| ✅ | seçim ve kabul › süresi dolan davet yedekteki sıradakine geçer; katılım onayı rol verir | 153 ms |
| ✅ | seçim ve kabul › puan, kriter üst sınırını aşamaz; yetkisiz kişi puanlayamaz | 35 ms |
| ✅ | seçim ve kabul › CSV formül enjeksiyonuna karşı kaçışlanır | 32 ms |

## `tests/integration/auth.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | kayıt ve doğrulama › kayıt doğrulama e-postasını kuyruğa yazar, şifre düz saklanmaz | 309 ms |
| ✅ | kayıt ve doğrulama › doğrulanmamış e-posta ile giriş yapılamaz | 80 ms |
| ✅ | kayıt ve doğrulama › e-posta doğrulama token'ı tek kullanımlık | 26 ms |
| ✅ | giriş › doğru bilgilerle oturum açılır ve token yalnızca hash olarak saklanır | 43 ms |
| ✅ | giriş › yanlış şifre ile var olmayan kullanıcı aynı hatayı verir | 255 ms |
| ✅ | giriş › 5 hatalı denemeden sonra hesap kilitlenir | 289 ms |
| ✅ | giriş › pasif kullanıcının oturumu geçersizdir | 88 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › var olmayan e-posta için de aynı yanıt döner | 8 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › sıfırlama bağlantısı ikinci kez kullanılamaz ve eski oturumlar iptal edilir | 101 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › eş zamanlı iki aktivasyon isteğinden yalnızca biri başarılı olur | 46 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › süresi dolmuş token reddedilir | 29 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › şifre değişince zorunlu değişim bayrağı kalkar | 52 ms |

## `tests/integration/authz.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör yalnızca kendi etkinliğini yönetebilir | 12 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör başka etkinliğe rol atayamaz | 4 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör global rol atayamaz | 3 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör kendi etkinliğine jüri atar; kaldırınca yetki anında düşer (kabul testi 12) | 39 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › yalnızca yönetici hesap pasifleştirebilir ve denetim kaydı düşer | 20 ms |

## `tests/integration/avatar.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | avatar servisi › giriş yapmamış kullanıcı kaydedemez | 2 ms |
| ✅ | avatar servisi › yeni kullanıcı seviye 1, XP 0 | 45 ms |
| ✅ | avatar servisi › kullanıcı kendi avatarını kaydeder; istemciden gelen userId yok sayılır | 28 ms |
| ✅ | avatar servisi › tüm başlangıç karakterleri seviye 1'de kullanılabilir | 39 ms |
| ✅ | avatar servisi › seviyesi yetmeyen kilitli parça sunucuda reddedilir | 5 ms |

## `tests/integration/community.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | duyurular › planlı duyuru zamanı gelince yalnızca hedef role ulaşır, bir kez | 34 ms |
| ✅ | medya › etkinliğe özel paylaşım dışarıdan görünmez; şikâyet eşiğinde gizlenir; moderatör geri açar | 165 ms |
| ✅ | medya › başkasının görselini paylaşamaz | 3 ms |
| ✅ | sertifika (kabul testi 22) › koşula göre üretilir, PDF oluşur, QR ile doğrulanır; iptal edilen belge geçersizdir | 343 ms |
| ✅ | bütçe ve rapor › gelir/gider ve sponsor nakdi bakiyeye yansır; yetkisiz göremez | 115 ms |
| ✅ | arşiv › yalnızca arşivlenmiş etkinlik görünür ve kişisel veri içermez | 48 ms |
| ✅ | HTML5 derleme › zip içinden dosya okunur; HTML5 olmayan sürüm servis edilmez | 22 ms |

## `tests/integration/dashboard.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | katılımcı paneli › giriş yapmamış kullanıcıya veri dönmez | 5 ms |
| ✅ | katılımcı paneli › etkinliği ve avatarı olmayan kullanıcıya sıradaki iş başvurmaktır; karakter isteğe bağlı kalır | 53 ms |

## `tests/integration/db-constraints.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | DB kısıtları › aynı etkinliğe mükerrer başvuru reddedilir | 12 ms |
| ✅ | DB kısıtları › global rol (eventId null) iki kez atanamaz | 12 ms |
| ✅ | DB kısıtları › geçersiz GNO CHECK kısıtına takılır | 15 ms |

## `tests/integration/delivery.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | dosya erişimi › etkinliğe özel ve gizlenen galeri görseli bağlantıyla da açılmaz | 89 ms |
| ✅ | dosya erişimi › eğitim materyalini katılımcı indirir, dışarıdan biri indiremez | 52 ms |
| ✅ | dosya erişimi › depoda bulunmayan dosya sunucu hatası değil, bulunamadı döner | 5 ms |
| ✅ | oyun kaydı › takım arkadaşı görselleri kaybetmeden günceller; paket yayınlanınca herkese açılır | 165 ms |
| ✅ | ekip yönetimi › organizatör e-postayla jüri ekler: şifresiz hesap ve aktivasyon e-postası oluşur, tekrar eklenemez | 51 ms |
| ✅ | e-posta kuyruğu ve şablonlar › etkinliğin kendi şablonu kullanılır; bilinmeyen alan reddedilir; varsayılana dönülür | 17 ms |
| ✅ | e-posta kuyruğu ve şablonlar › SMTP yoksa üretimde gönderildi sayılmaz; başarısızlar panelden yeniden denenir | 10 ms |
| ✅ | belgeler ve rapor › belge metni özelleşir; uzun metin PDF'e sığar | 169 ms |
| ✅ | belgeler ve rapor › PDF rapor yalnızca yetkiliye üretilir | 133 ms |
| ✅ | yönetim ve bakım › fakülte ve bölümü yalnızca yönetici düzenler; dolu fakülte silinmez | 81 ms |
| ✅ | yönetim ve bakım › süresi onaylanmış oturumun zamanı değişmez, başlığı değişir | 20 ms |
| ✅ | yönetim ve bakım › diğer oturumlar kapanır, bu oturum açık kalır; süresi geçmiş oturum temizlenir | 35 ms |
| ✅ | yönetim ve bakım › arşivlenmiş etkinlik değiştirilemez | 8 ms |

## `tests/integration/demo-screens.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › başvuru kriterleri ağırlıklarıyla kaydedilir; mükerrer ad reddedilir | 59 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › dinamik başvuru alanı: seçim alanı seçeneksiz reddedilir, anahtar tekrarı engellenir | 25 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › organizatör ekranları yetkisiz kullanıcıya kapalı (IDOR yok) | 3 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › denetim kaydı kritik işlemleri içerir ve yıllar arası rapor organizatörün etkinlikleriyle sınırlıdır | 19 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › kamp görünümü yalnızca katılımcıya açık | 10 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › galeri akışı ziyaretçiye yalnızca herkese açık içeriği gösterir | 12 ms |

## `tests/integration/event.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik yaşam döngüsü › yetkisiz kullanıcı etkinlik oluşturamaz/düzenleyemez | 8 ms |
| ✅ | etkinlik yaşam döngüsü › tema olmadan yayınlanamaz; taslak herkese görünmez | 59 ms |
| ✅ | etkinlik yaşam döngüsü › hatalı takım ayarı kaydedilmez | 18 ms |
| ✅ | etkinlik yaşam döngüsü › tema sürümlenir; yeni sürüm eskisini değiştirmez ve ön izlenebilir | 93 ms |
| ✅ | etkinlik yaşam döngüsü › ayarlar kopyalanır; yeni etkinliğin teması eskisini etkilemez (kabul testi 20) | 109 ms |
| ✅ | etkinlik yaşam döngüsü › arşivlenen etkinlik değiştirilemez ve geri alınamaz | 32 ms |
| ✅ | etkinlik yaşam döngüsü › başka etkinliğin SSS kaydı silinemez (IDOR) | 30 ms |

## `tests/integration/jam.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | yaratıcı girdi ve takımlar › yetersiz programcıda takım üretilmez (kabul testi 10) | 55 ms |
| ✅ | yaratıcı girdi ve takımlar › girdiler takım kurulana kadar gizli, sonra yalnızca takım içinde görünür (gereksinim 09) | 94 ms |
| ✅ | yaratıcı girdi ve takımlar › yeniden oluşturma gerekçe ister ve geçmişe yazılır | 49 ms |
| ✅ | Game Jam › tema açıklanmadan katılımcı okuyamaz (kabul testi 11) | 9 ms |
| ✅ | Game Jam › Jam başlayınca takım oyun kaydeder, sürüm teslim eder | 103 ms |
| ✅ | Game Jam › eş zamanlı teslimlerde sürüm numaraları çakışmaz ve atlamaz | 32 ms |
| ✅ | Game Jam › ayrılan üye takım alanına erişemez (kabul testi 12) | 111 ms |
| ✅ | Game Jam › süre sonrası teslim engellenir (kabul testi 13) | 33 ms |
| ✅ | jüri ve oylama › hatalı ağırlıklar reddedilir (kabul testi 15) | 19 ms |
| ✅ | jüri ve oylama › gönderilen değerlendirme kilitlenir; jüri yalnızca kendi kaydını görür (kabul testi 14) | 126 ms |
| ✅ | jüri ve oylama › sonuçlar açıklanmadan görünmez | 37 ms |
| ✅ | jüri ve oylama › eş zamanlı oylar tutarlı kalır, kullanıcı başına tek oy (kabul testi 24) | 273 ms |

## `tests/integration/participant-ui.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | katılımcı ekran servisleri › başvuru formu bağlamı açık dönemi ve boş başvuruyu döner; ziyaretçi de görür | 59 ms |
| ✅ | katılımcı ekran servisleri › taslak etkinlik formu bulunamaz | 10 ms |
| ✅ | katılımcı ekran servisleri › galeri yalnızca yayınlanmış oyunları listeler ve filtreyi doğrular | 19 ms |
| ✅ | katılımcı ekran servisleri › takımı olmayan kullanıcının aktif takımı yoktur | 7 ms |

## `tests/integration/storage.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | veritabanı depolama sürücüsü › yazar, okur, üzerine yazmaz ve siler | 210 ms |

## `tests/integration/training.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eğitim › eğitmen atanınca etkinlik rolü alır; program değişikliği katılımcıya bildirilir | 44 ms |
| ✅ | eğitim › katılımcı soru sorar, yalnızca eğitmen cevaplar; dışarıdan biri materyal göremez | 50 ms |
| ✅ | hakediş (kabul testleri 15-18) › onaylanan süreden otomatik hesaplanır; tarife değişince onaylı hakediş korunur | 86 ms |
| ✅ | hakediş (kabul testleri 15-18) › süre düzeltmesi kayıt altına alınır; ödenmiş hakediş düzeltilemez | 51 ms |
| ✅ | hakediş (kabul testleri 15-18) › eğitmen başkasının ücretini okuyamaz | 29 ms |
| ✅ | yoklama (kabul testleri 08, 09) › QR ile yoklama alınır, mükerrer kayıt reddedilir | 34 ms |
| ✅ | yoklama (kabul testleri 08, 09) › süresi dolmuş QR reddedilir; katılımcı olmayan QR kullanamaz | 43 ms |
| ✅ | yoklama (kabul testleri 08, 09) › manuel değişiklik geçmişe yazılır; devam oranı ve uyarı hesaplanır; öğrenci yalnız kendini görür | 156 ms |

## `tests/integration/upload.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | parçalı yükleme › parçalar sırası karışık gelse de dosya aynen birleşir ve yalnız bir kez kullanılır | 337 ms |
| ✅ | parçalı yükleme › başkasının yüklemesine parça eklenemez, dosyası kullanılamaz | 200 ms |
| ✅ | parçalı yükleme › ziyaretçi transkript boyutuna kadar yükler, fazlası ve yanlış boyutlu parça reddedilir | 277 ms |
| ✅ | parçalı yükleme › eksik yüklenen dosya kabul edilmez | 92 ms |
| ✅ | parçalı yükleme › süresi dolan yükleme kullanılamaz ve temizlenir | 118 ms |
| ✅ | parçalı yükleme › küçük dosya formla doğrudan gelir; boş alan yok sayılır | 1 ms |
| ✅ | parçalı yükleme › akış yanıtı içeriği bozmaz | 8 ms |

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
| ✅ | avatar › seviye ve unvan eşiklerden hesaplanır | 2 ms |
| ✅ | avatar › her parça çizilir ve ızgara dışına taşmaz | 156 ms |
| ✅ | avatar › renk yardımcısı sınırda kalır | 0 ms |
| ✅ | avatar › şema bilinmeyen parça, serbest ten rengi ve zararlı isim kabul etmez | 2 ms |

## `tests/unit/errors.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | toSafeError › AppError bilgisini korur | 2 ms |
| ✅ | toSafeError › bilinmeyen hatanın ayrıntısını sızdırmaz | 0 ms |
| ✅ | toSafeError › doğrulama hatası sunucu hatası sayılmaz ve ayrıntı sızdırmaz | 2 ms |

## `tests/unit/event-settings.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eventSettingsSchema › varsayılan ayarlar geçerli | 4 ms |
| ✅ | eventSettingsSchema › kontenjanı aşan takım kuralını reddeder | 1 ms |
| ✅ | eventSettingsSchema › 10 MB üstü transkript sınırını reddeder | 0 ms |

## `tests/unit/files.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | PDF güvenlik taraması › sıradan belgelerdeki açılış sayfası ve rastgele sıkıştırılmış baytlar engellenmez | 7 ms |
| ✅ | PDF güvenlik taraması › gizlenmiş ad ve sıkıştırılmış nesne akışındaki JavaScript yakalanır | 7 ms |
| ✅ | görsel ve video › görsel küçültülür, WebP'ye çevrilir ve EXIF (konum) bilgisi atılır | 153 ms |
| ✅ | görsel ve video › mp4 ve webm imzaları tanınır | 0 ms |
| ✅ | HTML5 paketi › index.html kökte veya tek klasörde olmalı; bozuk zip reddedilir | 3 ms |
| ✅ | HTML5 paketi › hatalı kodlanmış yol sunucu hatası değil, bulunamadı üretir | 0 ms |
| ✅ | e-posta şablonları › varsayılan metinler yalnızca tanımlı alanları kullanır ve hepsi dolar | 1 ms |

## `tests/unit/nav.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | menü › []: telefona sığan en fazla 4 ana öğe, tekrar yok | 1 ms |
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
| ✅ | belge seri numarası › biçimli ve benzersiz | 4 ms |

## `tests/unit/team-builder.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | buildTeams › PDF örneği: 16+8 kişi, 8 takım, her takımda 2 programcı + 1 tasarımcı | 65 ms |
| ✅ | buildTeams › yetersiz tasarımcıda takım üretmez (kabul testi 10) | 1 ms |
| ✅ | buildTeams › aynı tohum aynı sonucu, farklı tohum farklı sonucu verir; herkes tam bir kez atanır | 26 ms |
| ✅ | uyumlu takım önerisi › 'ikisi de olur' diyen yazılımcı eksik tasarımcı yerine geçer | 15 ms |
| ✅ | uyumlu takım önerisi › iki Öncü ayrı takımlara, seviyeler dengeli dağıtılır; her takıma açıklama üretilir | 22 ms |

## `tests/e2e/flows.spec.ts`

| Durum | Akış | Süre |
|---|---|---|
| ✅ | ziyaretçi: etkinlik, galeri ve belge doğrulama | 2.2 sn |
| ✅ | ziyaretçi: girişsiz başvuru ana sayfadan tamamlanır | 4.9 sn |
| ✅ | başvuru → organizatör kabulü → katılım onayı | 3.9 sn |
| ✅ | katılımcı: karakter yaratır, panelde ve takımda görür, görev ekler | 3.2 sn |
| ✅ | eğitmen manuel yoklama alır; jüri taslak kaydeder | 3.8 sn |
| ✅ | yetki: katılımcı yönetim ve kullanıcı ekranlarını göremez | 0.7 sn |
| ✅ | QR yoklama uçtan uca: eğitmen kod üretir, katılımcı girişten sonra yoklamaya döner, ikinci okutma reddedilir | 2.9 sn |
| ✅ | organizatör: tema sürümü, oyun yayını ve medya moderasyonu ekranları çalışır | 4.4 sn |
| ✅ | katılımcı: kamp sayfasında soru sorar, galeride yorum yapar | 2.3 sn |
| ✅ | ziyaretçi: HTML5 oyun sandbox içinde gerçekten çalışır | 0.7 sn |
| ✅ | başvuru: doğrulama hatasında yazılanlar kaybolmaz | 0.9 sn |
| ✅ | organizatör: ekip daveti, oturum düzenleme, e-posta şablonu ve PDF rapor | 3.9 sn |
| ✅ | yönetici: fakülte ve bölüm ekler | 1.3 sn |
| ✅ | telefon: katılımcının menüsü ekrana sığar, Diğer'den her yere ulaşılır | 1.2 sn |
| ✅ | organizatör: kapalı ayar bölümündeki hatalı alan açılır, düzeltilince kaydedilir | 1.3 sn |
