# BAÜN Game Jam Yönetim Platformu — Yol Haritası (taslak)

Kaynak: Game_Jam_Donem_Projesi.pdf. Ürün bir OYUN değil, kamp + Game Jam süreçlerini yöneten web uygulaması.

## Önerilen stack (onay bekliyor)
- Next.js (App Router) + TypeScript, tek repo, tek uygulama (UI + API route/server actions)
- PostgreSQL + Prisma (migrasyon, seed, unique/FK kısıtları, transaction)
- Auth: kendi oturum yönetimi (argon2 hash, DB session, rate limit) — rol + etkinlik bazlı yetki
- Arka plan işleri: pg-boss (e-posta kuyruğu, tekrar deneme, zamanlanmış tema/sonuç açıklama)
- Dosya: S3 uyumlu (Cloudflare R2), özel/genel bucket ayrımı, imzalı URL
- HTML5 oyun: ayrı origin + sandbox iframe
- UI: Tailwind + shadcn/ui, açık/koyu tema, etkinlik teması CSS değişkenleriyle
- Test: Vitest (birim/entegrasyon) + Playwright (E2E)
- Deploy: Vercel/Render + Neon Postgres (HTTPS)

## Fazlar (her faz = 1 thread, küçük PR'lar)
0. Kurulum: repo, CLAUDE.md (kurallar), lint/CI, deploy iskeleti
1. Veri modeli: Prisma şeması + ER diyagramı (tüm modüller, önce)
2. Auth + RBAC + denetim kaydı + güvenlik başlıkları (Mod 01, 22, 23)
3. Etkinlik, tema, yapılandırma paneli (02, 20)
4. Başvuru → değerlendirme → kabul + e-posta kuyruğu (03, 04, 05)
5. Eğitim, hakediş, yoklama/QR (06, 07, 08)
6. Yaratıcı girdi, takım, jam, teslim, jüri, oylama (09–13)
7. Duyuru, medya, sertifika, bütçe, arşiv, panel/rapor (14–19)
8. Kabul testleri 01–24, 3 örnek etkinlik seed, dokümanlar, canlıya alma (25–27)

## Token tasarrufu kuralları
- CLAUDE.md'de sabit kurallar; ajanlar PDF'yi tekrar okumaz, bu dosyayı okur
- Şema önce yazılır, modüller şemaya göre üretilir
- Faz başına tek thread, test sadece başarısız olanlar tekrar koşulur
- Kısa raporlar, gereksiz dosya okuma yok
