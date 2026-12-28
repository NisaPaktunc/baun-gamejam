# Çalışan uygulamada güvenlik kontrolleri

Üretim: 2026-12-28T06:26:37.686Z · Komut: `node scripts/security-check.mjs`

**Sonuç:** 29/29 kontrol geçti, 0 başarısız

Yerel üretim derlemesine (`next build` + `next start`) ve sentetik demo verisine karşı gerçek HTTP istekleriyle yapılır. “Kontrol” satırları, engelin herkese değil yalnızca yetkisize uygulandığını gösterir.

| Alan | Kontrol | Sonuç | Görülen |
|---|---|:-:|---|
| Oturum | Çerez `__Host-` önekli, HttpOnly, Secure, SameSite=Lax | ✅ | __Host-sid |
| Oturum | Çerezdeki değer veritabanında düz metin olarak bulunmuyor | ✅ | eşleşme yok |
| CSRF | Kontrol: kendi kaynağından giriş isteği oturum açar | ✅ | HTTP 200 |
| CSRF | Yabancı `Origin` ile gönderilen aynı istek reddedilir, oturum açılmaz | ✅ | HTTP 500 |
| Hız sınırı | Aynı e-postaya art arda hatalı giriş sınırlanır | ✅ | 11. denemede engellendi |
| Enjeksiyon | Giriş formunda SQL enjeksiyonu denemesi oturum açmaz | ✅ | HTTP 200 |
| Yetki | Dışa aktarma uçları (5 rapor), oturumsuz: 401 | ✅ | 401, 401, 401, 401, 401 |
| Yetki | Dışa aktarma uçları (5 rapor), katılımcı: 403 | ✅ | 403, 403, 403, 403, 403 |
| Yetki | Dışa aktarma uçları (5 rapor), eğitmen: 403 | ✅ | 403, 403, 403, 403, 403 |
| Yetki | Dışa aktarma uçları (5 rapor), organizatör (kontrol): 200 | ✅ | 200, 200, 200, 200, 200 |
| Yetki | Öğrenci transkripti, oturumsuz: 401 | ✅ | HTTP 401 |
| Yetki | Öğrenci transkripti, başka katılımcı: 404 | ✅ | HTTP 404 |
| Yetki | Öğrenci transkripti, organizatör (kontrol): 200 | ✅ | HTTP 200 |
| Yetki | Başkasının belge PDF'i, oturumsuz: reddedilir | ✅ | HTTP 401 |
| Yetki | Başkasının belge PDF'i, başka katılımcı: reddedilir | ✅ | HTTP 404 |
| Yetki | Sistem geneli denetim kaydı katılımcıya, eğitmene ve organizatöre kapalı; yöneticiye açık (kontrol) | ✅ | kapalı, kapalı, kapalı, açık |
| Yetki | `/api/cron` anahtarsız ve yanlış anahtarla reddedilir | ✅ | 401, 401 |
| Hata yönetimi | Biçimi bozuk kimlik sunucu hatası üretmez | ✅ | HTTP 422 |
| Dosya | Özel dosya `attachment`, `no-store` ve `sandbox` politikasıyla iner | ✅ | üç başlık da var |
| Yükleme | Ziyaretçi 10 MB üstünde yükleme başlatamaz | ✅ | HTTP 422 |
| Yükleme | Başkasının yüklemesine parça eklenemez (oturumsuz, başka kullanıcı: 404); sahibi ekler (kontrol: 204) | ✅ | 404, 404, 204 |
| XSS | `/etkinlikler` adresindeki betik sayfaya ham olarak yazılmaz | ✅ | HTTP 200 |
| XSS | `/belge-dogrula/` adresindeki betik sayfaya ham olarak yazılmaz | ✅ | HTTP 200 |
| Enjeksiyon | Aramada SQL enjeksiyonu denemesi hata üretmez | ✅ | HTTP 200 |
| Oyun izolasyonu | Oyun yanıtı `sandbox` politikasıyla gelir, `allow-same-origin` yok | ✅ | HTTP 200 |
| Oyun izolasyonu | Değiştirilmiş imza ve üst dizine çıkan yol reddedilir | ✅ | 404, 404 |
| Başlıklar | CSP, HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy | ✅ | tamamı var |
| Başlıklar | Sunucu teknolojisi `X-Powered-By` ile açıklanmıyor | ✅ | başlık yok |
| Gizli bilgi | Tarayıcıya giden dosyalarda gizli anahtar veya adı yok | ✅ | 39 dosya tarandı |
