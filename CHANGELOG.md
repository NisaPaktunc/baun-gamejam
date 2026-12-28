# Sürüm notları

## Yayımlanmamış — Teslim hazırlığı
- 4 MB'ı aşan dosyalar parça parça yüklenir; 10 MB'lık transkript canlı sitede de çalışır. Ara sıra donan başvuru formu düzeltildi.
- Canlı siteyi her demo hesabıyla deneyen betik ve iş akışı.
- Yeni: güvenlik raporu, tekrarlanabilir güvenlik kontrolü betiği, teslim listesi ve gereksinim karşılık tablosu; test raporunda uçtan uca testler.
- Yedekleme belgesi gerçek geri yükleme denemesiyle güncellendi; çalışmayan `pg_dump` komutu düzeltildi.
- Düzeltme: API'ye biçimi bozuk kimlik gönderilince sunucu hatası yerine 422 dönüyor.
- Test: eş zamanlı başvuru ve eş zamanlı oyun teslimi.
- Zamanlanmış işler (planlı duyuru, davet süresi, hatırlatma, e-posta) günlük cron'u beklemeden site ziyaretiyle de çalışır; en çok 10 dakikada bir.
- Hatırlatmalar: başvuru son tarihi ve eğitim eklendi; hepsi e-postayla da gider. Süreler etkinlik ayarlarında, 0 kapatır.
- Etkinlik temasındaki yazı tipi siteyle birlikte yüklenir ve başlıklar dahil etkinlik sayfasının tamamında görünür.
- Raporlar rol, sınıf ve fakülteye göre süzülür; CSV ve PDF aynı filtreyi kullanır.
- Organizatör takıma çalışma alanı ayırır; takım kendi alanını ve ekipmanını görür. Aynı alan iki takıma verilemez.
- Yönetici için sistem geneli işlem kayıtları ekranı (`/panel/denetim`): giriş, şifre ve rol işlemleri dahil.

## 0.13.0 — Sadeleştirme
- Başvuru takibi: girişsiz başvuran, e-postasındaki kişisel bağlantıyla (`/basvuru-takip`) durumunu görür ve son tarihe kadar bilgilerini düzeltir. Yedek listeye alınana artık e-posta gider.
- Menü: her rolde en fazla 4 ana öğe ve "Diğer"; okunmamış bildirim sayısı görünür; telefonda ekrana sığar. Ziyaretçi menüsü ana sayfada da var.
- Katılımcı ana sayfası tek bir "sıradaki iş" gösterir; henüz katılmamış kişiye boş kutular gösterilmez.
- Organizatör: 12 sekme 5 grupta toplandı, açık sayfa belli; fakülte, sınıf, rol ve tekrar başvuru dağılımı özet ekranında.
- Ayarlar 5 bölüme, takım sayfası 3 sekmeye ayrıldı. Sayfa adresleri değişmedi.
- Küçük yazılar, etiketler ve düğmeler okunaklı yazı tipinde; "Üs", "Kontrol odası" gibi adlar yerine düz adlar.

## 0.12.0 — Teslim öncesi denetim
- Düzeltme: formlar doğrulama hatasında yazılanları silmiyor; oyun kaydı güncellenince ekran görüntüleri ve emeği geçenler kaybolmuyor; oturum güncellemesi görevlileri silmiyor; davet süresi dolunca yedekten çağırma kontenjan doluyken durmuyor; bildirim bağlantıları doğru sayfaya gidiyor; tablolar telefonda sayfayı taşırmıyor.
- Düzeltme: 10 dakikalık zamanlanmış iş (geçersiz YAML) ve demo verisi görevi (görselleri kalıcı olmayan diske yazıyordu); HTML5 oyunlar yalıtılmış çerçevede kendi dosyalarını yükleyebiliyor.
- E-posta: SMTP yoksa "gönderildi" sayılmıyor; istekten hemen sonra gönderiliyor; organizatör durumu görüyor, başarısızları yeniden deniyor, şablonları düzenliyor.
- Güvenlik: etkinliğe özel ve gizlenen görseller bağlantıyla açılmıyor; içerik güvenliği politikası; görsellerden konum bilgisi siliniyor; zip bombası sınırı; arşiv etkinliklerde yazma koruması; süresi dolan verilerin temizliği.
- Yeni ekranlar: e-postayla ekip daveti, eğitim oturumu düzenleme, takım profili, materyal dosyası, tema görselleri ve sponsor logosu, belge metinleri, PDF rapor, fakülte/bölüm yönetimi, galeride video, diğer cihazlardan çıkış.

## 0.11.0 — Demo için eksiksiz ekranlar
- Organizatör: ayarlar (kontenjan, eşikler, seçim kriterleri, dinamik form alanları, SSS, sponsor), tema sürümleri ön izleme/yayın, bütçe ve lojistik, hakediş onayı, sonuçlar/ödül/oyun yayını/sertifika iptali, medya moderasyonu, denetim kaydı, yıllar arası karşılaştırma.
- Katılımcı: kamp sayfası (devam, materyal, soru-cevap, geri bildirim, yaratıcı girdiler), galeri ve canlı duvar, profil, bildirimler.
- Eğitmen: materyal, soru-cevap, uyarı gönderimi, mentor talepleri, kamerasız test için yoklama bağlantısı. Görevli paneli ve rol bazlı menü.
- Etkinlik sayfası yayındaki temayı (yazı tipi, bölümler, hero) uygular; arşiv görünümü. Açık/koyu tema.
- Girişten sonra yoklama sayfasına güvenli dönüş. Zengin demo verisi ve [demo rehberi](docs/demo.md).

## 0.10.0 — Tüm roller için arayüz
- Katılımcı: başvuru formu (transkript yükleme, dinamik alanlar, süre içinde düzenleme), başvurularım ve davet onayı, takım alanı (görev panosu, devlog, destek, oyun kaydı, sürüm yükleme, jüri sürümü), oyun galerisi, oyun sayfası ve halkın favorisi oyu, sertifikalar, QR yoklama.
- Organizatör: genel bakış ve CSV dışa aktarma, aşama takvimi, yayın durumu, başvuru puanlama/karar/seçim, takım ön izleme ve gerekçeli değişiklik, eğitim oturumu ve jüri kriterleri, eksik değerlendirme ve sıralama, Jam teması ve süre uzatma, duyurular, belge düzenleme.
- Eğitmen: oturumlar, otomatik yenilenen süreli QR, manuel yoklama, hakediş. Jüri: taslak/gönder değerlendirme. Yönetici: kullanıcı ve rol yönetimi, yeni etkinlik.
- Playwright uçtan uca testleri (CI'da ayrı iş), 404 ve panel hata ekranları.

## 0.9.0 — Oyun evreni arayüzü
- Piksel art avatar: 6 başlangıç karakteri; saç, yüz, kıyafet, alt, ayakkabı, aksesuar ve renkler ayrı ayrı. Parçalar DB'de ayrı saklanır, her ekranda aynı çizilir.
- XP ve seviye gerçek etkinlikten türetilir (devam, takım, teslim, sertifika); ağırlık, eşik, unvan ve kozmetik kilitleri DB'de.
- Karakter stüdyosu (/panel/karakter): önü/arkası, yakınlaştırma, rastgele, sıfırla; kilitli parçalar sunucuda da reddedilir.
- Katılımcı paneli: karakterli hero, aktif görev, Jam geri sayımı, eğitim ilerlemesi, aşama hattı, takım, başarımlar, bildirimler.
- Tasarım sistemi: gece moru / elektrik mor / asit-lime, piksel köşeler, oyun menüsü gezinmesi; giriş ve ana sayfa yeni temada.

## 0.8.0
- Örnek veri: 3 etkinlik (başvuru açık / eğitim-Jam / arşiv), demo rol hesapları
- Dokümanlar: README, mimari, API, tehdit analizi, kabul testleri, test raporu, yedekleme, sınırlılıklar

## 0.7.0 — Topluluk ve raporlar
Duyuru ve hatırlatmalar, medya ve moderasyon, QR doğrulamalı PDF sertifika, bütçe ve lojistik, arşiv, raporlar, HTML5 izole oynatma.

## 0.6.0 — Yarışma
Yaratıcı girdiler, dengeli takım oluşturma, zamanlı tema, görev/devlog/destek, sürümlü teslim, jüri, ödüller, halkın favorisi.

## 0.5.0 — Eğitim kampı
Eğitim planlama, materyal, soru-cevap, değerlendirme; tarife bazlı hakediş; manuel ve QR yoklama.

## 0.4.0 — Başvuru ve seçim
Güvenli dosya yükleme, başvuru, puanlama, sıralama, kontenjanlı kabul, davet ve yedek, e-posta kuyruğu.

## 0.3.0 — Etkinlik
Etkinlik yaşam döngüsü, sürümlü tema, ayar kopyalama.

## 0.2.0 — Kimlik ve yetki
Kayıt, doğrulama, giriş, sıfırlama, rol/etkinlik yetkisi, denetim kaydı.

## 0.1.0 — Temel
Proje iskeleti, veri modeli, CI.
