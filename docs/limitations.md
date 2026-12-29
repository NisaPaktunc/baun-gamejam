# Bilinen sınırlılıklar ve politikalar

## Sınırlılıklar

- **Öğrenci durumu doğrulaması:** OBS entegrasyonu varsayılmamıştır. Doğrulama, etkinlik ayarındaki üniversite alan adına (`ogr.balikesir.edu.tr`) gönderilen tek kullanımlık e-posta bağlantısıyla yapılır; transkript organizatör tarafından incelenir.
- **Hesap oluşturma:** Başvuru girişsiz yapılır. Kabul edilen öğrenciye ve davet edilen ekip üyesine e-postayla süreli aktivasyon bağlantısı gider; şifreyi yalnızca e-postanın sahibi belirler. Bu nedenle bu adım e-posta sunucusu gerektirir (sonraki madde).
- **Canlı sitede e-posta gönderimi kapalı:** Canlı sitede (Vercel) e-posta sunucusu tanımlı değildir. E-postalar üretilir ama gönderilmez; kaybolmadan kuyrukta bekler ve organizatörün Duyurular sayfasında uyarı görünür. Bu yüzden canlıda başvuru onayı, yeni hesap aktivasyonu ve şifre sıfırlama e-postaları alıcıya ulaşmaz; demo hesapları ve uygulama içi bildirimler etkilenmez. Göndermeyi açmak için `SMTP_URL` ve `MAIL_FROM` ortam değişkenleri eklenip site yeniden yayınlanır. `demo-` ile başlayan uydurma adreslere hiçbir zaman e-posta gönderilmez.
- **Girişsiz başvuru takibi:** Başvuru e-postasındaki bağlantı `SESSION_SECRET` ile imzalıdır ve yalnızca o başvuruyu açar; oturum açmaz. Bağlantıyı ele geçiren kişi, son tarihe kadar başvuruyu görüp düzenleyebilir. Karar verilince, süre bitince veya hesap açılınca kişisel bilgi göstermez. `SESSION_SECRET` değişirse eski bağlantılar çalışmaz.
- **Dosya deposu:** Yerel disk veya veritabanı (`STORAGE_DRIVER=db`). Çok sayıda büyük dosya beklenen kurulumda S3 uyumlu sürücü (`StorageDriver` arayüzü) eklenmelidir.
- **Zararlı dosya taraması:** İçerik imzası, PDF aktif içerik ve zip boyut kontrolü yapılır; görseller yeniden kodlanır. Antivirüs (ör. ClamAV) entegrasyonu yoktur.
- **Video:** Yüklenen video yeniden kodlanmaz; MP4 (H.264) her tarayıcıda oynar.
- **İçerik güvenliği politikası:** Sayfalar kısmen statik üretildiği için satır içi betiklere (`unsafe-inline`) izin verilir; betik, çerçeve ve bağlantı kaynakları yine uygulamanın kendisiyle sınırlıdır.
- **Zamanlanmış işler:** Vercel'in cron'u günde bir çalışır; aradaki işleri panel ve etkinlik sayfası ziyaretleri en çok 10 dakikada bir tetikler. Hiç ziyaret olmayan saatlerde süresi dolan davetler, hatırlatmalar ve planlı duyurular ilk ziyarete kadar bekler; bu istenmiyorsa `.github/workflows/cron.yml` etkinleştirilir. Jam temasının açılması cron'a bağlı değildir, saat her istekte kontrol edilir.
- **Hız sınırı ve IP:** IP bazlı sınır `X-Forwarded-For` başlığının ilk değerini kullanır. Başka bir sunucuda çalıştırılırsa, önündeki ters vekilin bu başlığı istemciden geldiği gibi geçirmeyip kendisinin yazması gerekir. E-posta bazlı giriş sınırı ve hesap kilidi IP'den bağımsızdır.
- **İki adımlı giriş yok:** Yönetici ve organizatör hesapları yalnızca parola ve hesap kilidiyle korunur.
- **Oyunların kaynağı:** `GAME_ORIGIN` tanımlı değilse oyunlar aynı alan adından, `sandbox` politikasıyla (opak köken) sunulur. Ayrı alan adı ek bir koruma katmanı olur.
- **Performans ölçümü:** Tek makinede ve ağ gecikmesi olmadan yapılmıştır; canlı ortamın kapasitesini göstermez.
- **Bağımlılık:** `mysql2` (yalnızca Prisma CLI içinden gelir, uygulama kullanmaz) güvenlik uyarısı nedeniyle `package.json` › `overrides` ile yamalı sürüme sabitlenmiştir.

## Veri saklama

| Veri | Saklama |
|---|---|
| Transkriptler | Etkinlik arşivlenip sonuç aşaması bittikten 1 yıl sonra içerik otomatik silinir (`retention.service.ts`) |
| Reddedilen başvurular | Önceki ret önceliği için saklanır; silme talebinde elle anonimleştirilir |
| Oturumlar, token'lar, hız sınırı sayaçları | Süresi dolunca zamanlanmış işle temizlenir |
| Denetim kayıtları | Kalıcı (kişisel veri içermez) |
| Arşiv sayfaları | Kalıcı; yalnızca ad-soyad ve rol içerir |

Kullanıcı silme talebinde hesap pasifleştirilir ve kişisel alanlar anonimleştirilir; arşivdeki ad-soyad talep üzerine kaldırılır.

## Dosya yükleme boyutu (Vercel)
Vercel sunucusuz fonksiyonları tek istekte yaklaşık 4,5 MB kabul eder. Bu yüzden toplamı 4 MB'ı aşan dosyalar tarayıcıda 3 MB'lık parçalara bölünür, `/api/uploads` ile geçici olarak saklanır ve form gönderilince birleştirilip doğrulanır. Transkript sınırı (10 MB) canlı sitede de geçerlidir. Yarım kalan yüklemeler bir saat sonra geçersiz olur ve temizlenir.

Bir dosya en fazla `NEXT_PUBLIC_MAX_UPLOAD_MB` olabilir: kendi sunucuda 100 MB, Vercel'de 25 MB. Vercel'de dosyalar veritabanında tutulduğu için sınır düşüktür; daha büyük oyunlarda takımlar indirme bağlantısı alanını (itch.io vb.) kullanır.
