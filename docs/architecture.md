# Mimari

## Genel bakış

Tek bir Next.js uygulaması (App Router) içinde katmanlı mimari:

```mermaid
flowchart LR
  B[Tarayıcı] -->|HTTPS| A[src/app: sayfa, server action, route]
  A --> S[src/modules: servisler<br/>Zod doğrulama + yetki + iş kuralı]
  S --> L[src/lib: authz, audit, rate-limit, csv, crypto]
  S --> P[(PostgreSQL<br/>Prisma)]
  S --> F[(Dosya deposu)]
  S --> O[EmailOutbox]
  C[Cron /api/cron] --> W[Kuyruk işleyici] --> SMTP
  W --> O
  B -. sandbox iframe .-> G[/api/play: HTML5 oyun<br/>opak köken/]
```

| Katman | Sorumluluk | Kural |
|---|---|---|
| `src/app` | UI, form girişleri, HTTP | İş mantığı yok; servisi çağırır, `toSafeError` ile yanıtlar |
| `src/modules/*/*.service.ts` | İş kuralları | İlk iş: girdi doğrulama (Zod) ve sunucu tarafı yetki (`authorize`, kaynak sahipliği) |
| `src/lib` | Kesişen kaygılar | Yetki matrisi, denetim kaydı, hız sınırı, hata tipleri |
| Prisma + PostgreSQL | Veri ve bütünlük | Benzersizlik, FK, CHECK kısıtları veritabanında |

## Teknoloji seçimleri ve gerekçeler

| Seçim | Gerekçe |
|---|---|
| **Next.js (tek uygulama)** | UI ve API aynı TypeScript kod tabanında; server action'lar POST + Origin kontrolüyle yerleşik CSRF koruması sağlar; tek deploy. |
| **PostgreSQL** | İlişkisel model, `FOR UPDATE` / `SKIP LOCKED`, `NULLS NOT DISTINCT`, CHECK kısıtları; eş zamanlılık gereksinimleri için gerekli. |
| **Prisma 7** | Tip güvenli sorgular (SQL injection'a karşı parametreli), migrasyon geçmişi. |
| **Zod** | Tek şemadan hem çalışma zamanı doğrulaması hem TypeScript tipi. |
| **DB tabanlı oturum** (JWT değil) | Anında iptal (çıkış, şifre değişimi, hesap pasifleştirme, rol kaldırma). |
| **Argon2id** | OWASP önerisi parola özeti (m=19 MiB, t=2). |
| **Outbox deseni** | E-posta iş kaydıyla aynı transaction'da; SMTP kesintisi kabulü geri almaz, yeniden denenir. |
| **DB tabanlı hız sınırı** | Sunucusuz ortamda bellek paylaşılmaz; atomik UPSERT ile doğru sayım. |
| **Vitest + gerçek DB** | Kısıt ve eş zamanlılık davranışı ancak gerçek PostgreSQL'de doğrulanabilir. |

## Eş zamanlılık ve bütünlük desenleri

| Senaryo | Çözüm |
|---|---|
| Mükerrer başvuru / yoklama / oy / jüri kaydı | `@@unique` → P2002 yakalanıp `CONFLICT` |
| Son kontenjana iki eş zamanlı kabul | Transaction içinde `SELECT … FROM "Event" … FOR UPDATE`, sonra sayım |
| Tek kullanımlık token | Koşullu `UPDATE … WHERE usedAt IS NULL AND expiresAt > now()`; etkilenen satır = 1 |
| Davet yanıtı, durum geçişleri, jüri kilidi, hakediş durumu | Koşullu `updateMany` (beklenen eski durum `WHERE`'de) |
| Başvuru güncelleme | İyimser kilit (`version` alanı) |
| E-posta kuyruğu | `FOR UPDATE SKIP LOCKED` + `sendAfter` kiralama |
| Global rol tekrarı (eventId NULL) | `UNIQUE … NULLS NOT DISTINCT` (migrasyonda) |

## Yapılandırma ilkesi (Gereksinim 20)

Kontenjanlar, öncelikler, devam eşiği, QR süresi, yaratıcı girdi türleri, takım kuralları, sertifika koşulları → `Event.settings` (`src/modules/event/settings.schema.ts`, kaydedilirken Zod ile doğrulanır). Başvuru alanları, seçim ve jüri kriterleri/ağırlıkları, ücret tarifeleri, e-posta ve sertifika şablonları, tarihler ve temalar ayrı tablolarda. Yeni etkinlik önceki etkinlikten kopyalanabilir.

## Geçmişin korunması

- Arşivlenmiş etkinlik salt okunurdur; tema sürümlenir (yeni sürüm eskisini değiştirmez).
- Onaylı hakediş tarife anlık görüntüsünü (`rateSnapshot`) saklar.
- Kritik işlemler `AuditLog`'a yazılır (kişisel veri olmadan).

## Uzun işlemler ve harici servisler

- E-posta, davet süresi, planlı duyuru ve hatırlatmalar istekte değil `/api/cron` üzerinden çalışır.
- GitHub API 5 sn zaman aşımlı; hata durumunda `null` döner, akış devam eder.
- SMTP hatasında üstel geri çekilme, 5 denemede `FAILED`, panelden yeniden kuyruk.

## Hata yönetimi

Tüm iş hataları `AppError(code, message)`. `toSafeError` bilinmeyen hataları `500 / "Beklenmeyen bir hata"` olarak döner; ayrıntı ve yığın izi istemciye gitmez.
