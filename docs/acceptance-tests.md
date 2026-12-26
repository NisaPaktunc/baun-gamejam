# Kritik kabul testleri (PDF bölüm 26)

| No | Beklenen davranış | Otomatik test |
|---|---|---|
| 01 | Mükerrer başvuru engellenir | `tests/integration/application.test.ts` › mükerrer başvuru |
| 02 | Son kontenjan için eş zamanlı iki kabul kotayı aşmaz | `application.test.ts` › eş zamanlı iki kabul |
| 03 | Önceki ret tanınır | `application.test.ts` › önceki yıl reddedilen |
| 04 | E-posta hatasında kabul korunur ve tekrar gönderilir | `application.test.ts` › e-posta hatası |
| 05 | Geçici kimlik bilgisi yeniden kullanılamaz | `auth.test.ts` › sıfırlama / eş zamanlı aktivasyon |
| 06 | Başkasının transkriptine erişim engellenir | `application.test.ts` › başkasının transkripti |
| 07 | Yetkisiz etkinliğe erişim engellenir | `authz.test.ts` › organizatör yalnız kendi etkinliği |
| 08 | Süresi dolmuş QR reddedilir | `training.test.ts` › süresi dolmuş QR |
| 09 | Mükerrer yoklama reddedilir | `training.test.ts` › QR mükerrer |
| 10 | Yetersiz tasarımcıda tutarsız takım üretilmez | `tests/unit/team-builder.test.ts`, `jam.test.ts` |
| 11 | Yarışma teması erken okunamaz | `jam.test.ts` › tema açıklanmadan |
| 12 | Ayrılan üyenin yetkileri güncellenir | `jam.test.ts` › ayrılan üye, `authz.test.ts` › rol kaldırma |
| 13 | Süre sonrası teslim engellenir | `jam.test.ts` › süre sonrası teslim |
| 14 | Başka jürinin puanı değiştirilemez | `jam.test.ts` › değerlendirme kilidi |
| 15 | Hatalı ağırlıklar reddedilir | `jam.test.ts` › hatalı ağırlıklar |
| 16 | Onaylı hakediş korunur | `training.test.ts` › tarife değişince korunur |
| 17 | Süre düzeltmesi denetlenir | `training.test.ts` › düzeltme kaydı |
| 18 | Başka kişinin ücreti okunamaz | `training.test.ts` › başkasının ücreti |
| 19 | Zararlı/izinsiz dosya reddedilir | `application.test.ts` › PDF olmayan dosya, `unit/files.test.ts` › PDF güvenlik taraması ve HTML5 paketi |
| 20 | Yeni görsel tema eskiyi etkilemez | `event.test.ts` › ayarlar kopyalanır; yeni etkinliğin teması eskisini etkilemez |
| 21 | GitHub kesintisinde sistem çalışır | `unit/application-logic.test.ts` › GitHub kesintisi |
| 22 | İptal edilen belge geçersizdir | `community.test.ts` › sertifika |
| 23 | HTML5 oyun izoledir | `unit/play.test.ts`, `community.test.ts` › HTML5 derleme |
| 24 | Eş zamanlı oylar tutarlı kalır | `jam.test.ts` › eş zamanlı oylar |

Dosya adları `tests/integration/` altındadır, `unit/` ile başlayanlar `tests/unit/` altında. Son çalıştırmanın sonuçları: [test raporu](test-report.md).

Bölüm 25'in istediği eş zamanlı başvuru ve teslim: `application.test.ts` › aynı kişinin eş zamanlı 5 başvurusu, `jam.test.ts` › eş zamanlı teslimlerde sürüm numaraları.
