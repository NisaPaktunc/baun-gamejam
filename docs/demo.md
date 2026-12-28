# Demo rehberi (hoca sunumu)

## 1. Kurulum (bir kez)

Gereksinimler: Node.js 22+, PostgreSQL 16.

```bash
cp .env.example .env              # DATABASE_URL, APP_URL=http://localhost:3000, SESSION_SECRET (≥32 karakter)
npm install
npx prisma migrate deploy
SEED_DEMO_PASSWORD="Demo12345!" npm run db:seed
npm run dev                       # http://localhost:3000
```

Demo sırasında bir şey bozulursa seed komutunu tekrar çalıştırmak tüm veriyi demo başlangıcına döndürür (giriş deneme sınırları da sıfırlanır).

## 2. Hesaplar (şifre: `Demo12345!`)

| Rol | E-posta |
|---|---|
| Katılımcı | `demo-katilimci@ogr.balikesir.edu.tr` |
| Başvuru sahibi (2027) | `demo-basvuru@ogr.balikesir.edu.tr` |
| Organizatör | `demo-organizator@balikesir.edu.tr` |
| Eğitmen | `demo-egitmen@balikesir.edu.tr` |
| Yardımcı eğitmen | `demo-yardimci@balikesir.edu.tr` |
| Jüri | `demo-juri@balikesir.edu.tr` |
| Yönetici | `demo-admin@balikesir.edu.tr` |
| Diğer öğrenciler | `demo-ogr01` … `demo-ogr23` `@ogr.balikesir.edu.tr` |

Etkinlikler: **2027** başvurusu açık, **2026** eğitim bitti ve Jam sürüyor, **2025** arşivlenmiş.

## 3. Önerilen akış (~15 dk)

1. **Ziyaretçi** — `/` ana sayfa, `/etkinlikler` (yıl/arşiv filtresi), `/etkinlik/game-jam-2025` (tema uygulanmış arşiv sayfası, kazananlar), `/oyunlar` → “Yankı Labirenti” veya “Son Ses” tarayıcıda oynatma, sağ üstten açık/koyu tema.
2. **Başvuru sahibi** — `/panel/basvurularim` → 2027 başvuru formu (transkript yükleme, dinamik alan), süre içinde düzenleme.
3. **Katılımcı** — `/panel` ana sayfa (sıradaki iş, geri sayım, bildirimler) → `/panel/karakter` karakter stüdyosu → `/panel/kamp` devam durumu, materyaller, soru-cevap, geri bildirim, yaratıcı girdiler → `/panel/takim` üç sekme: görevler, oyun ve teslim, günlük ve destek → `/galeri` fotoğraf/video yükleme, beğeni, yorum → `/panel/bildirimler`, `/panel/sertifikalar`.
4. **Eğitmen (QR yoklama)** — `/panel/egitim` → bugünkü “Jam mentor oturumu” → QR’ı aç. Ekran otomatik yenilenir.
   - İkinci bir tarayıcıda (veya gizli pencerede) `demo-ogr01` ile giriş yapıp QR altındaki **Yoklama bağlantısı** kutusundaki adresi açın → “Yoklaman alındı”. Giriş yapılmamışsa önce girişe, sonra otomatik yoklamaya döner.
   - Telefonla okutmak için `.env` içinde `APP_URL`’i bilgisayarın yerel IP’si yapın (ör. `http://192.168.1.20:3000`) ve `npm run dev -- -H 0.0.0.0` ile açın.
   - Aynı sayfada manuel yoklama, materyal ekleme, soruları yanıtlama, değişiklik geçmişi.
5. **Organizatör** — `/panel/yonetim/game-jam-2026`, 5 bölüm (Genel, Başvurular, Eğitim, Jam ve sonuçlar, Ayarlar ve diğer): Özet (dağılım grafikleri, CSV ve PDF rapor, aşamalar), Başvurular (puanlama, GitHub özeti, asil/yedek), Takımlar, Eğitim & jüri (oturum düzenleme, ekip daveti), Jam (tema, süre uzatma, destek talepleri), Duyurular (e-posta durumu ve şablonları), Sonuçlar (sıralama, ödül, oyunu yayınla, sertifika üret/iptal, belge metni), Medya (moderasyon kuyruğu), Bütçe, Hakediş (süre onayı, ödeme onayı), Ayarlar (kontenjan, eşikler, kriterler, tema sürümü, logo ve kapak ön izle/yayınla, SSS, sponsor), Denetim kaydı.
6. **Jüri** — `/panel/juri` → “Yankı Labirenti”: kriter puanları, taslak kaydet, gönder (gönderince kilitlenir).
7. **Yönetici** — `/panel/kullanicilar` rol atama, `/panel/fakulteler` fakülte ve bölümler, `/panel/denetim` işlem kayıtları, `/panel/yonetim` yeni etkinlik ve yıllar arası karşılaştırma.
8. **Belge doğrulama** — bir sertifika PDF’indeki QR veya `/belge-dogrula/[seri]`.
