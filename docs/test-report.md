# Test raporu

Testler gerçek PostgreSQL üzerinde çalışır (CI'da `postgres:16` servisi). Yalnızca sentetik veri kullanılır.

| Tür | Komut | Çalıştırma | Geçen | Başarısız |
|---|---|---|---|---|
| Birim ve entegrasyon | `npx vitest run` | 2026-12-26T19:22:45.751Z | 160/160 | 0 |
| Uçtan uca (tarayıcı, üretim derlemesi) | `npx playwright test` | 2026-12-26T19:24:55.828Z | 16/16 | 0 |

Kabul testlerinin karşılığı: [kabul testleri](acceptance-tests.md). Güvenlik: [güvenlik raporu](security-report.md). Yük ölçümü: [performans](performance.md).

## `tests/unit/application-logic.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | computeScore › ağırlıklı ortalamayı 0-100 ölçeğinde hesaplar, hakem ortalaması alır | 2 ms |
| ✅ | computeScore › 2-3. sınıf ve önceki ret önceliği eklenir | 0 ms |
| ✅ | e-posta şablonu › HTML çıktısında değerleri kaçışlar, konuya satır sonu enjekte edilemez | 1 ms |
| ✅ | dosya politikası › içerik imzasına göre tür belirler; uzantıya güvenmez | 1 ms |
| ✅ | dosya politikası › JavaScript içeren PDF zararlı sayılır | 1 ms |
| ✅ | dosya politikası › dosya adındaki yol karakterlerini temizler | 1 ms |
| ✅ | GitHub kesintisi (kabul testi 21) › API erişilemezse null döner, hata fırlatmaz | 1 ms |

## `tests/unit/avatar.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | avatar › seviye ve unvan eşiklerden hesaplanır | 3 ms |
| ✅ | avatar › her parça çizilir ve ızgara dışına taşmaz | 142 ms |
| ✅ | avatar › renk yardımcısı sınırda kalır | 0 ms |
| ✅ | avatar › şema bilinmeyen parça, serbest ten rengi ve zararlı isim kabul etmez | 3 ms |

## `tests/unit/errors.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | toSafeError › AppError bilgisini korur | 2 ms |
| ✅ | toSafeError › bilinmeyen hatanın ayrıntısını sızdırmaz | 0 ms |
| ✅ | toSafeError › doğrulama hatası sunucu hatası sayılmaz ve ayrıntı sızdırmaz | 3 ms |

## `tests/unit/event-settings.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eventSettingsSchema › varsayılan ayarlar geçerli | 6 ms |
| ✅ | eventSettingsSchema › kontenjanı aşan takım kuralını reddeder | 1 ms |
| ✅ | eventSettingsSchema › 10 MB üstü transkript sınırını reddeder | 0 ms |

## `tests/unit/files.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | PDF güvenlik taraması › sıradan belgelerdeki açılış sayfası ve rastgele sıkıştırılmış baytlar engellenmez | 2 ms |
| ✅ | PDF güvenlik taraması › gizlenmiş ad ve sıkıştırılmış nesne akışındaki JavaScript yakalanır | 5 ms |
| ✅ | görsel ve video › görsel küçültülür, WebP'ye çevrilir ve EXIF (konum) bilgisi atılır | 147 ms |
| ✅ | görsel ve video › mp4 ve webm imzaları tanınır | 0 ms |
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
| ✅ | HTML5 oyun izolasyonu (kabul testi 23) › yanıtlar opak kökenli sandbox'ta çalışır (allow-same-origin yok) | 1 ms |
| ✅ | belge seri numarası › biçimli ve benzersiz | 5 ms |

## `tests/unit/team-builder.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | buildTeams › PDF örneği: 16+8 kişi, 8 takım, her takımda 2 programcı + 1 tasarımcı | 62 ms |
| ✅ | buildTeams › yetersiz tasarımcıda takım üretmez (kabul testi 10) | 1 ms |
| ✅ | buildTeams › aynı tohum aynı sonucu, farklı tohum farklı sonucu verir; herkes tam bir kez atanır | 42 ms |
| ✅ | uyumlu takım önerisi › 'ikisi de olur' diyen yazılımcı eksik tasarımcı yerine geçer | 6 ms |
| ✅ | uyumlu takım önerisi › iki Öncü ayrı takımlara, seviyeler dengeli dağıtılır; her takıma açıklama üretilir | 38 ms |

## `tests/integration/application.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | başvuru › mükerrer başvuru engellenir (kabul testi 01) | 189 ms |
| ✅ | başvuru › aynı kişinin eş zamanlı 5 başvurusundan yalnızca biri kaydedilir | 219 ms |
| ✅ | başvuru › başvuru süresi bitince veya karar verilince başvuru düzenlenemez | 138 ms |
| ✅ | başvuru › üniversite dışı e-posta başvuramaz | 20 ms |
| ✅ | başvuru › başkasının transkriptini kullanamaz ve okuyamaz (kabul testi 06) | 144 ms |
| ✅ | başvuru › PDF olmayan veya 10 MB üstü dosya reddedilir (kabul testi 19) | 13 ms |
| ✅ | takım uyumu alanları › karakterler yalnızca açık rızayla saklanır; aynı karakter iki kez seçilemez | 82 ms |
| ✅ | girişsiz başvuru › şifresiz başvuru sahibi, transkript ve başvuru birlikte oluşur; giriş ve şifre sıfırlama kapalıdır | 115 ms |
| ✅ | girişsiz başvuru › kabul edilen girişsiz başvurana aktivasyon bağlantısı gider, şifre belirleyince giriş yapar | 146 ms |
| ✅ | girişsiz başvuru › üniversite dışı e-posta, şifreli hesabın e-postası ve eksik/geçersiz transkript reddedilir | 64 ms |
| ✅ | girişsiz başvuru › aynı öğrenci numarasıyla ikinci başvuruda kayıt da oluşmaz (tek transaction) | 62 ms |
| ✅ | başvuru takip bağlantısı › e-postadaki kişisel bağlantı durumu gösterir ve süre içinde güncelletir | 102 ms |
| ✅ | başvuru takip bağlantısı › başka başvurunun kimliğiyle kurulan veya bozuk bağlantı reddedilir | 113 ms |
| ✅ | başvuru takip bağlantısı › süre bitince, karar verilince veya hesap açılınca bağlantı kişisel veri döndürmez ve düzenletmez | 235 ms |
| ✅ | başvuru takip bağlantısı › yedeğe kalan herkese bir kez e-posta gider; seçim yeniden kesinleştirilince tekrarlanmaz | 483 ms |
| ✅ | seçim ve kabul › son kontenjan için eş zamanlı iki kabul kotayı aşmaz (kabul testi 02) | 267 ms |
| ✅ | seçim ve kabul › önceki yıl reddedilen aday tanınır ve öncelik puanı alır (kabul testi 03) | 161 ms |
| ✅ | seçim ve kabul › e-posta hatasında kabul kaydı korunur ve yeniden denenir (kabul testi 04) | 147 ms |
| ✅ | seçim ve kabul › süresi dolan davet yedekteki sıradakine geçer; katılım onayı rol verir | 322 ms |
| ✅ | seçim ve kabul › puan, kriter üst sınırını aşamaz; yetkisiz kişi puanlayamaz | 54 ms |
| ✅ | seçim ve kabul › CSV formül enjeksiyonuna karşı kaçışlanır | 77 ms |

## `tests/integration/auth.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | kayıt ve doğrulama › kayıt doğrulama e-postasını kuyruğa yazar, şifre düz saklanmaz | 247 ms |
| ✅ | kayıt ve doğrulama › doğrulanmamış e-posta ile giriş yapılamaz | 69 ms |
| ✅ | kayıt ve doğrulama › e-posta doğrulama token'ı tek kullanımlık | 42 ms |
| ✅ | giriş › doğru bilgilerle oturum açılır ve token yalnızca hash olarak saklanır | 77 ms |
| ✅ | giriş › yanlış şifre ile var olmayan kullanıcı aynı hatayı verir | 129 ms |
| ✅ | giriş › 5 hatalı denemeden sonra hesap kilitlenir | 179 ms |
| ✅ | giriş › pasif kullanıcının oturumu geçersizdir | 59 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › var olmayan e-posta için de aynı yanıt döner | 7 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › sıfırlama bağlantısı ikinci kez kullanılamaz ve eski oturumlar iptal edilir | 156 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › eş zamanlı iki aktivasyon isteğinden yalnızca biri başarılı olur | 75 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › süresi dolmuş token reddedilir | 70 ms |
| ✅ | şifre sıfırlama ve geçici kimlik (kabul testi 05) › şifre değişince zorunlu değişim bayrağı kalkar | 68 ms |

## `tests/integration/authz.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör yalnızca kendi etkinliğini yönetebilir | 22 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör başka etkinliğe rol atayamaz | 7 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör global rol atayamaz | 3 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › organizatör kendi etkinliğine jüri atar; kaldırınca yetki anında düşer (kabul testi 12) | 34 ms |
| ✅ | etkinlik bazlı yetki (kabul testi 07) › yalnızca yönetici hesap pasifleştirebilir ve denetim kaydı düşer | 19 ms |

## `tests/integration/avatar.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | avatar servisi › giriş yapmamış kullanıcı kaydedemez | 16 ms |
| ✅ | avatar servisi › yeni kullanıcı seviye 1, XP 0 | 94 ms |
| ✅ | avatar servisi › kullanıcı kendi avatarını kaydeder; istemciden gelen userId yok sayılır | 80 ms |
| ✅ | avatar servisi › tüm başlangıç karakterleri seviye 1'de kullanılabilir | 159 ms |
| ✅ | avatar servisi › seviyesi yetmeyen kilitli parça sunucuda reddedilir | 32 ms |

## `tests/integration/community.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | duyurular › planlı duyuru zamanı gelince yalnızca hedef role ulaşır, bir kez | 66 ms |
| ✅ | medya › etkinliğe özel paylaşım dışarıdan görünmez; şikâyet eşiğinde gizlenir; moderatör geri açar | 168 ms |
| ✅ | medya › başkasının görselini paylaşamaz | 3 ms |
| ✅ | sertifika (kabul testi 22) › koşula göre üretilir, PDF oluşur, QR ile doğrulanır; iptal edilen belge geçersizdir | 401 ms |
| ✅ | bütçe ve rapor › gelir/gider ve sponsor nakdi bakiyeye yansır; yetkisiz göremez | 97 ms |
| ✅ | arşiv › yalnızca arşivlenmiş etkinlik görünür ve kişisel veri içermez | 46 ms |
| ✅ | HTML5 derleme › zip içinden dosya okunur; HTML5 olmayan sürüm servis edilmez | 30 ms |

## `tests/integration/dashboard.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | katılımcı paneli › giriş yapmamış kullanıcıya veri dönmez | 7 ms |
| ✅ | katılımcı paneli › etkinliği ve avatarı olmayan kullanıcıya sıradaki iş başvurmaktır; karakter isteğe bağlı kalır | 79 ms |

## `tests/integration/db-constraints.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | DB kısıtları › aynı etkinliğe mükerrer başvuru reddedilir | 19 ms |
| ✅ | DB kısıtları › global rol (eventId null) iki kez atanamaz | 38 ms |
| ✅ | DB kısıtları › geçersiz GNO CHECK kısıtına takılır | 16 ms |

## `tests/integration/delivery.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | dosya erişimi › etkinliğe özel ve gizlenen galeri görseli bağlantıyla da açılmaz | 176 ms |
| ✅ | dosya erişimi › eğitim materyalini katılımcı indirir, dışarıdan biri indiremez | 133 ms |
| ✅ | dosya erişimi › depoda bulunmayan dosya sunucu hatası değil, bulunamadı döner | 22 ms |
| ✅ | oyun kaydı › takım arkadaşı görselleri kaybetmeden günceller; paket yayınlanınca herkese açılır | 328 ms |
| ✅ | ekip yönetimi › organizatör e-postayla jüri ekler: şifresiz hesap ve aktivasyon e-postası oluşur, tekrar eklenemez | 91 ms |
| ✅ | e-posta kuyruğu ve şablonlar › etkinliğin kendi şablonu kullanılır; bilinmeyen alan reddedilir; varsayılana dönülür | 24 ms |
| ✅ | e-posta kuyruğu ve şablonlar › SMTP yoksa üretimde gönderildi sayılmaz; başarısızlar panelden yeniden denenir | 20 ms |
| ✅ | belgeler ve rapor › belge metni özelleşir; uzun metin PDF'e sığar | 398 ms |
| ✅ | belgeler ve rapor › PDF rapor yalnızca yetkiliye üretilir | 178 ms |
| ✅ | yönetim ve bakım › fakülte ve bölümü yalnızca yönetici düzenler; dolu fakülte silinmez | 79 ms |
| ✅ | yönetim ve bakım › süresi onaylanmış oturumun zamanı değişmez, başlığı değişir | 37 ms |
| ✅ | yönetim ve bakım › diğer oturumlar kapanır, bu oturum açık kalır; süresi geçmiş oturum temizlenir | 60 ms |
| ✅ | yönetim ve bakım › arşivlenmiş etkinlik değiştirilemez | 17 ms |

## `tests/integration/demo-screens.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › başvuru kriterleri ağırlıklarıyla kaydedilir; mükerrer ad reddedilir | 66 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › dinamik başvuru alanı: seçim alanı seçeneksiz reddedilir, anahtar tekrarı engellenir | 21 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › organizatör ekranları yetkisiz kullanıcıya kapalı (IDOR yok) | 2 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › denetim kaydı kritik işlemleri içerir ve yıllar arası rapor organizatörün etkinlikleriyle sınırlıdır | 13 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › kamp görünümü yalnızca katılımcıya açık | 9 ms |
| ✅ | yeni yönetim ekranları: yetki ve iş kuralları › galeri akışı ziyaretçiye yalnızca herkese açık içeriği gösterir | 19 ms |

## `tests/integration/event.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | etkinlik yaşam döngüsü › yetkisiz kullanıcı etkinlik oluşturamaz/düzenleyemez | 6 ms |
| ✅ | etkinlik yaşam döngüsü › tema olmadan yayınlanamaz; taslak herkese görünmez | 28 ms |
| ✅ | etkinlik yaşam döngüsü › hatalı takım ayarı kaydedilmez | 9 ms |
| ✅ | etkinlik yaşam döngüsü › tema sürümlenir; yeni sürüm eskisini değiştirmez ve ön izlenebilir | 57 ms |
| ✅ | etkinlik yaşam döngüsü › ayarlar kopyalanır; yeni etkinliğin teması eskisini etkilemez (kabul testi 20) | 64 ms |
| ✅ | etkinlik yaşam döngüsü › arşivlenen etkinlik değiştirilemez ve geri alınamaz | 16 ms |
| ✅ | etkinlik yaşam döngüsü › başka etkinliğin SSS kaydı silinemez (IDOR) | 11 ms |

## `tests/integration/gaps.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | hatırlatmalar › başvuru son tarihi ve eğitim yalnızca ilgililere, eş zamanlı çalışmada bile bir kez gider | 181 ms |
| ✅ | hatırlatmalar › süre dışındaysa veya ayar 0 ise gitmez | 32 ms |
| ✅ | hatırlatmalar › eski etkinlik ayarına varsayılan süreler eklenir | 1 ms |
| ✅ | ziyaretle tetiklenen zamanlanmış işler › on dakikada bir çalışır ve süresi gelen duyuruyu dağıtır | 129 ms |
| ✅ | rapor filtresi › ekran, CSV ve başvuru listesi aynı filtreyi kullanır; geçersiz değer yok sayılır | 333 ms |
| ✅ | takım çalışma alanı › organizatör ayırır, takım alanını ve ekipmanını görür; aynı alan ikinci takıma verilemez | 80 ms |
| ✅ | sistem geneli işlem kaydı › yalnızca yönetici görür; etkinlik dışı kayıtları içerir ve türe göre süzer | 87 ms |

## `tests/integration/jam.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | yaratıcı girdi ve takımlar › yetersiz programcıda takım üretilmez (kabul testi 10) | 77 ms |
| ✅ | yaratıcı girdi ve takımlar › girdiler takım kurulana kadar gizli, sonra yalnızca takım içinde görünür (gereksinim 09) | 121 ms |
| ✅ | yaratıcı girdi ve takımlar › yeniden oluşturma gerekçe ister ve geçmişe yazılır | 63 ms |
| ✅ | Game Jam › tema açıklanmadan katılımcı okuyamaz (kabul testi 11) | 9 ms |
| ✅ | Game Jam › Jam başlayınca takım oyun kaydeder, sürüm teslim eder | 63 ms |
| ✅ | Game Jam › eş zamanlı teslimlerde sürüm numaraları çakışmaz ve atlamaz | 63 ms |
| ✅ | Game Jam › ayrılan üye takım alanına erişemez (kabul testi 12) | 50 ms |
| ✅ | Game Jam › süre sonrası teslim engellenir (kabul testi 13) | 13 ms |
| ✅ | jüri ve oylama › hatalı ağırlıklar reddedilir (kabul testi 15) | 10 ms |
| ✅ | jüri ve oylama › gönderilen değerlendirme kilitlenir; jüri yalnızca kendi kaydını görür (kabul testi 14) | 57 ms |
| ✅ | jüri ve oylama › sonuçlar açıklanmadan görünmez | 17 ms |
| ✅ | jüri ve oylama › eş zamanlı oylar tutarlı kalır, kullanıcı başına tek oy (kabul testi 24) | 103 ms |

## `tests/integration/participant-ui.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | katılımcı ekran servisleri › başvuru formu bağlamı açık dönemi ve boş başvuruyu döner; ziyaretçi de görür | 139 ms |
| ✅ | katılımcı ekran servisleri › taslak etkinlik formu bulunamaz | 34 ms |
| ✅ | katılımcı ekran servisleri › galeri yalnızca yayınlanmış oyunları listeler ve filtreyi doğrular | 42 ms |
| ✅ | katılımcı ekran servisleri › takımı olmayan kullanıcının aktif takımı yoktur | 24 ms |

## `tests/integration/storage.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | veritabanı depolama sürücüsü › yazar, okur, üzerine yazmaz ve siler | 291 ms |

## `tests/integration/training.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | eğitim › eğitmen atanınca etkinlik rolü alır; program değişikliği katılımcıya bildirilir | 85 ms |
| ✅ | eğitim › katılımcı soru sorar, yalnızca eğitmen cevaplar; dışarıdan biri materyal göremez | 64 ms |
| ✅ | hakediş (kabul testleri 15-18) › onaylanan süreden otomatik hesaplanır; tarife değişince onaylı hakediş korunur | 60 ms |
| ✅ | hakediş (kabul testleri 15-18) › süre düzeltmesi kayıt altına alınır; ödenmiş hakediş düzeltilemez | 57 ms |
| ✅ | hakediş (kabul testleri 15-18) › eğitmen başkasının ücretini okuyamaz | 13 ms |
| ✅ | yoklama (kabul testleri 08, 09) › QR ile yoklama alınır, mükerrer kayıt reddedilir | 45 ms |
| ✅ | yoklama (kabul testleri 08, 09) › süresi dolmuş QR reddedilir; katılımcı olmayan QR kullanamaz | 29 ms |
| ✅ | yoklama (kabul testleri 08, 09) › manuel değişiklik geçmişe yazılır; devam oranı ve uyarı hesaplanır; öğrenci yalnız kendini görür | 84 ms |

## `tests/integration/upload.test.ts`

| Durum | Test | Süre |
|---|---|---|
| ✅ | parçalı yükleme › parçalar sırası karışık gelse de dosya aynen birleşir ve yalnız bir kez kullanılır | 377 ms |
| ✅ | parçalı yükleme › başkasının yüklemesine parça eklenemez, dosyası kullanılamaz | 176 ms |
| ✅ | parçalı yükleme › ziyaretçi transkript boyutuna kadar yükler, fazlası ve yanlış boyutlu parça reddedilir | 235 ms |
| ✅ | parçalı yükleme › eksik yüklenen dosya kabul edilmez | 133 ms |
| ✅ | parçalı yükleme › süresi dolan yükleme kullanılamaz ve temizlenir | 183 ms |
| ✅ | parçalı yükleme › küçük dosya formla doğrudan gelir; boş alan yok sayılır | 1 ms |
| ✅ | parçalı yükleme › akış yanıtı içeriği bozmaz | 15 ms |

## `tests/e2e/flows.spec.ts`

| Durum | Akış | Süre |
|---|---|---|
| ✅ | ziyaretçi: etkinlik, galeri ve belge doğrulama | 2.3 sn |
| ✅ | ziyaretçi: girişsiz başvuru ana sayfadan tamamlanır | 4.6 sn |
| ✅ | başvuru → organizatör kabulü → katılım onayı | 2.8 sn |
| ✅ | katılımcı: karakter yaratır, panelde ve takımda görür, görev ekler | 2.3 sn |
| ✅ | eğitmen manuel yoklama alır; jüri taslak kaydeder | 2.4 sn |
| ✅ | yetki: katılımcı yönetim ve kullanıcı ekranlarını göremez | 1.0 sn |
| ✅ | QR yoklama uçtan uca: eğitmen kod üretir, katılımcı girişten sonra yoklamaya döner, ikinci okutma reddedilir | 2.8 sn |
| ✅ | organizatör: tema sürümü, oyun yayını ve medya moderasyonu ekranları çalışır | 3.3 sn |
| ✅ | katılımcı: kamp sayfasında soru sorar, galeride yorum yapar | 1.5 sn |
| ✅ | ziyaretçi: HTML5 oyun sandbox içinde gerçekten çalışır | 0.4 sn |
| ✅ | başvuru: doğrulama hatasında yazılanlar kaybolmaz | 0.4 sn |
| ✅ | organizatör: ekip daveti, oturum düzenleme, e-posta şablonu ve PDF rapor | 2.8 sn |
| ✅ | yönetici: fakülte ve bölüm ekler | 0.8 sn |
| ✅ | telefon: katılımcının menüsü ekrana sığar, Diğer'den her yere ulaşılır | 1.1 sn |
| ✅ | organizatör: kapalı ayar bölümündeki hatalı alan açılır, düzeltilince kaydedilir | 1.4 sn |
| ✅ | rapor filtresi, çalışma alanı, tema yazı tipi ve yönetici işlem kaydı | 7.0 sn |
