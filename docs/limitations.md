# Bilinen sınırlılıklar ve politikalar

## Sınırlılıklar

- **Öğrenci durumu doğrulaması:** OBS entegrasyonu varsayılmamıştır. Doğrulama, etkinlik ayarındaki üniversite alan adına (`ogr.balikesir.edu.tr`) gönderilen tek kullanımlık e-posta bağlantısıyla yapılır; transkript organizatör tarafından incelenir.
- **Hesap oluşturma akışı:** Başvuru sahibi, e-posta doğrulaması için başvurudan önce hesap açar. Kabul edildiğinde aynı hesaba etkinlik katılımcı rolü verilir; organizatörün başvurusuz eklediği kişiler için aktivasyon bağlantısı (`ACTIVATION` token) akışı mevcuttur.
- **Dosya deposu:** Varsayılan sürücü yerel disktir. Sunucusuz üretim ortamında kalıcılık için S3 uyumlu sürücü (`StorageDriver` arayüzü) eklenmelidir.
- **Zararlı dosya taraması:** İçerik imzası ve PDF aktif içerik kontrolü yapılır; antivirüs (ör. ClamAV) entegrasyonu yoktur.
- **Görsel optimizasyonu:** Next.js görsel bileşenine bırakılmıştır; yüklemede yeniden boyutlandırma yapılmaz.
- **Arayüz:** Tasarım sistemi teslim sonrası uygulanacak; servis katmanı tüm işlevleri sağlar.
- **PDF rapor:** Sertifikalar PDF'tir; yönetim raporları CSV olarak dışa aktarılır.

## Veri saklama

| Veri | Saklama |
|---|---|
| Transkriptler | Etkinlik arşivlendikten 1 yıl sonra silinir |
| Reddedilen başvurular | Önceki ret önceliği için öğrenci no + durum 3 yıl; diğer alanlar 1 yıl |
| Oturumlar, token'lar, hız sınırı sayaçları | Süresi dolduktan sonra temizlenir |
| Denetim kayıtları | 3 yıl |
| Arşiv sayfaları | Kalıcı; yalnızca ad-soyad ve rol içerir |

Kullanıcı silme talebinde hesap pasifleştirilir ve kişisel alanlar anonimleştirilir; arşivdeki ad-soyad talep üzerine kaldırılır.

## Dosya yükleme boyutu (Vercel)
Uygulama transkript (10 MB) ve oyun paketi (100 MB) dosyalarını server action ile alır (`next.config.ts` → `bodySizeLimit: 100mb`). Vercel sunucusuz fonksiyonları tek istekte yaklaşık 4.5 MB kabul eder. Vercel'de büyük oyun paketleri için takımların indirme bağlantısı alanını (itch.io vb.) kullanması önerilir; kendi sunucuda (Node) çalıştırıldığında sınır geçerli değildir.
