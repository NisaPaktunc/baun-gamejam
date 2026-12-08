# Gereksinim özeti (kaynak: dönem projesi PDF)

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
26 Kabul testleri 01–24 (bkz. PDF bölüm 26) — her biri otomatik testle karşılanacak.
27 Teslim: GitHub (anlamlı commit, branch), README, kurulum, mimari, ER, yetki matrisi, API, tehdit analizi, test raporu; canlı HTTPS, demo hesaplar, 3+ örnek etkinlik (açık / eğitim-yarışma / arşiv).
