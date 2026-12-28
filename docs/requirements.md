# Gereksinimler ve karşılıkları

Kaynak: dönem projesi ödev metni. İlk tablo her maddenin kodda, ekranda ve testte nerede olduğunu gösterir; altında maddelerin özeti vardır. Bilinen eksik ve kısıtlar: [sınırlılıklar](limitations.md).

## Nerede?

Servisler `src/modules/` altındadır. Organizatör ekranları `/panel/yonetim/[etkinlik]/…` adresindedir.

| No | Konu | Servis | Ekran | Test |
|---|---|---|---|---|
| 01 | Kullanıcı ve yetki | `users`, `auth`, `src/lib/authz.ts` | `/panel/kullanicilar`, `/panel/profil` | `auth`, `authz` |
| 02 | Etkinlik ve tema | `event` | `ayarlar`, `/etkinlik/[slug]` | `event`, `unit/event-settings` |
| 03 | Başvuru | `application`, `faculty` | `/etkinlik/[slug]/basvuru`, `/basvuru-takip`, `/panel/basvurularim` | `application` |
| 04 | Değerlendirme ve seçim | `application` | `basvurular` | `application`, `unit/application-logic` |
| 05 | Kabul ve katılım | `application`, `notify` | `/aktivasyon`, `/panel/basvurularim` | `application`, `auth`, `delivery` |
| 06 | Eğitim kampı | `training` | `egitim-juri`, `/panel/egitim`, `/panel/kamp` | `training` |
| 07 | Hakediş | `training/payout` | `hakedis`, `/panel/egitim` | `training` |
| 08 | Yoklama | `training/attendance` | `/panel/egitim/[id]`, `/yoklama` | `training`, uçtan uca QR akışı |
| 09 | Yaratıcı girdiler | `team/creative` | `/panel/kamp` | `jam` |
| 10 | Takım oluşturma | `team` | `takimlar`, `/panel/takim` | `unit/team-builder`, `jam`, `gaps` |
| 11 | Game Jam süreci | `jam` | `jam`, `/panel/takim` | `jam` |
| 12 | Teslim ve yayın | `jam/game`, `play` | `/panel/takim`, `sonuclar`, `/oyun/[slug]` | `jam`, `unit/play`, `community` |
| 13 | Jüri ve oylama | `jury` | `/panel/juri`, `sonuclar`, `/oyun/[slug]` | `jam` |
| 14 | Duyuru ve bildirim | `announce`, `notify` | `duyurular`, `ayarlar` (hatırlatma saatleri), `/panel/bildirimler` | `community`, `delivery`, `gaps` |
| 15 | Medya | `media` | `/galeri`, `/galeri/duvar/[slug]`, `medya` | `community` |
| 16 | Sertifika | `certificate` | `sonuclar`, `/panel/sertifikalar`, `/belge-dogrula/[seri]` | `community` |
| 17 | Sponsor ve bütçe | `budget`, `event` | `butce`, `ayarlar`, `takimlar` (çalışma alanı) | `community`, `gaps` |
| 18 | Arşiv | `archive` | `/etkinlikler`, `/etkinlik/[slug]` | `community` |
| 19 | İstatistik ve rapor | `report` | Özet (filtreli rapor, CSV, PDF), `/panel/yonetim` | `delivery`, `demo-screens`, `gaps` |
| 20 | Yapılandırma | `event/settings.schema.ts` | `ayarlar`, `egitim-juri` | `unit/event-settings`, `event` |
| 21 | Mimari ve veritabanı | | [mimari](architecture.md), [ER](er-diagram.md), [yedekleme](backup.md) | `db-constraints` |
| 22 | Kimlik ve yetki | `auth` | [yetki matrisi](authorization-matrix.md) | `auth`, `authz` |
| 23 | Web ve API güvenliği | `src/lib/`, `next.config.ts` | `denetim`, `/panel/denetim`, [güvenlik raporu](security-report.md) | [güvenlik kontrolleri](security-checks.md) |
| 24 | Dosya ve kişisel veri | `files`, `maintenance` | [güvenlik raporu](security-report.md), [saklama](limitations.md#veri-saklama) | `unit/files`, `storage`, `upload`, `delivery` |
| 25 | Arayüz, performans, test | | [performans](performance.md), [test raporu](test-report.md) | `tests/e2e` |
| 26 | Kabul testleri | | [kabul testleri](acceptance-tests.md) | 24 maddenin tamamı |
| 27 | Teslim | | [teslim listesi](delivery.md) | |

## Özet

01 Kullanıcı/yetki: sistem yöneticisi, organizatör, eğitmen, yardımcı eğitmen, jüri, katılımcı, başvuru sahibi, ziyaretçi; çoklu rol, etkinlik bazlı yetki; profil, aktif/pasif, şifre değiştirme/sıfırlama.
02 Etkinlik/tema: taslak/yayın/arşiv, aynı yıl çoklu etkinlik, ayar kopyalama; aşamalar, programcı/tasarımcı kontenjanı; logo/kapak/renk/font/düzen, sponsor, SSS, geri sayım, ön izleme; eski temalar korunur.
03 Başvuru: zorunlu alanlar (ad, öğr. no, tel, e-posta, fakülte, bölüm, sınıf, GNO, kategori, transkript ≤10MB) + isteğe bağlı (GitHub, portfolyo, deneyim, teknoloji, motivasyon); sadece BAÜN e-postası doğrulama (OBS yok); dinamik alanlar; mükerrer engeli; süre içinde güncelleme; e-posta.
04 Seçim: filtre, transkript, GitHub API, organizatör bağımsız puan+not, dinamik ağırlıklı kriterler, 2-3. sınıf önceliği, önceki ret önceliği, asil/yedek, gerekçeli manuel seçim, dışa aktarma.
05 Kabul: otomatik hesap, tek kullanımlık geçici şifre veya süreli aktivasyon; onay/ret, son tarih, yedek davet; e-posta durumu ve yeniden deneme.
06 Eğitim: oturum planlama, çoklu eğitmen, takvim, değişiklik bildirimi, materyal, soru-cevap, değerlendirme.
07 Hakediş: kişi/eğitim bazlı tarife, planlanan/gerçekleşen süre, organizatör onayı, otomatik ücret, durumlar (bekliyor/onaylandı/ödendi), tarife değişince eski onaylılar korunur, düzeltme kaydı, eğitmen yalnız kendini görür, rapor dışa aktarma.
08 Yoklama: manuel + süreli QR, mükerrer engel, geç/mazeretli/mazeretsiz, yapılandırılabilir eşik, oran, uyarı, değişiklik geçmişi.
09 Yaratıcı girdi: 2 kavram, 2 renk, 1 cümle (yapılandırılabilir); son tarihe kadar düzenleme; takım kurulana kadar gizli, sonra yalnız takım içinde.
10 Takım: sayı/büyüklük/dağılım ayarı, dengeli rastgele atama, ön izleme, yeniden oluşturma, gerekçeli manuel değişiklik, geçmiş, üye ayrılması, takım profili/çalışma alanı.
11 Jam: tema belirlenen saatte otomatik açıklanır (öncesinde erişilemez), kurallar, geri sayım, süre uzatma, görevler, devlog, GitHub linki, destek talepleri, izleme.
12 Teslim: oyun kaydı alanları, sürümlü teslim, son tarih kontrolü, jüri sürümü kesinleştirme, onaylı yayın, kalıcı sayfa, HTML5 oyun izole ortamda.
13 Jüri: etkinlik bazlı atama, dinamik kriter/ağırlık, taslak, geri bildirim, eksik takibi, onaylı puan korunur, eşitlik kuralı, çoklu ödül, zamanlı sonuç; halkın favorisi (mükerrer/kötüye kullanım engeli).
14 Duyuru/bildirim: rol/etkinlik bazlı, planlı, uygulama içi + e-posta, okundu, şablonlar, hatırlatmalar.
15 Medya: foto/video, beğeni, yorum, etiket, şikâyet, moderasyon, albüm, filtre, görünürlük, canlı duvar, görsel optimizasyon.
16 Sertifika: rol bazlı belgeler, şablon, PDF, koşula göre otomatik, benzersiz no/QR doğrulama, iptal.
17 Sponsor/bütçe: sponsor, nakdi/ayni, gelir/gider, eğitmen maliyeti bütçeye, envanter, alan tahsisi, yemek, organizatör görevleri, maliyet raporu.
18 Arşiv: temasını koruyan kalıcı etkinlik sayfası, oyunlar, kazananlar, istatistik, yıl filtresi, kişisel veri yayınlanmaz.
19 Panel: başvuru/kabul/fakülte/devam/eğitim/hakediş/teslim/jüri/bütçe raporları, grafik, Excel/CSV/PDF.
20 Yapılandırma: tüm kurallar panelden, kodda sabit yok.
21 Mimari/DB: katmanlı, TS, merkezi hata, ortam ayrımı, uzun işler kuyrukta, harici servis kesintisi yönetimi; normalizasyon, ER, indeks, kısıt, transaction, migrasyon, seed, yedekleme.
22 Auth: güvenli oturum + iptal, parola hash, süreli tek kullanımlık token, sunucu tarafı rol/etkinlik/sahiplik yetkisi, giriş hız sınırı.
23 Web/API: SQLi, XSS, CSRF, IDOR, doğrulama, rate limit, HTTPS, güvenlik başlıkları, gizli anahtar yok, güvenli hata, denetim kaydı.
24 Dosya/veri: tür/içerik/boyut kontrolü, güvenli ad, kota, özel/genel ayrımı, transkript yetkili erişim, oyunlar ana sunucuda çalışmaz, saklama/silme politikası, sentetik veri.
25 UI/test: modern, mobil, rol panelleri, açık/koyu, erişilebilirlik, durum ekranları; sayfalama, sunucu filtre, önbellek; birim/entegrasyon/E2E, performans testi.
26 Kabul testleri 01–24 (bkz. PDF bölüm 26) — her biri otomatik testle karşılanır.
27 Teslim: GitHub (anlamlı commit, branch), README, kurulum, mimari, ER, yetki matrisi, API, tehdit analizi, test raporu; canlı HTTPS, demo hesaplar, 3+ örnek etkinlik (açık / eğitim-yarışma / arşiv).
