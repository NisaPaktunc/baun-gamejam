# CLAUDE.md — ajan kuralları (önce bunu oku, PDF'yi tekrar okuma)

Proje: BAÜN Oyun Geliştirme Kampı ve Game Jam Yönetim Platformu (dönem projesi).
Gereksinim özeti: `docs/requirements.md`. Yol haritası: `docs/roadmap.md`.

## Stack
Next.js (App Router, src/) · TypeScript strict · PostgreSQL + Prisma 7 (adapter-pg) · Zod · Tailwind + shadcn/ui · Vitest · Playwright.

## Katmanlar (zorunlu)
- `src/app/**` → yalnızca UI ve route/server action girişleri. İş mantığı yok.
- `src/modules/<modül>/` → `*.service.ts` (iş kuralı + yetki), `*.repo.ts` (Prisma erişimi), `*.schema.ts` (Zod).
- `src/lib/` → ortak: `db`, `env`, `errors`, `auth`, `audit`.
- Hatalar `AppError` ile atılır; istemciye `toSafeError` sonucu gider.

## Güvenlik kuralları (her PR)
- Her service fonksiyonu ilk iş yetkiyi SUNUCUDA kontrol eder (rol + etkinlik + kaynak sahipliği). IDOR yok.
- Tüm girdi Zod ile doğrulanır. Ham SQL yok (gerekirse `$queryRaw` tagged template).
- Kritik işlemler transaction içinde ve `AuditLog`'a yazılır. Loglarda kişisel/gizli veri yok.
- Sabit değer yok: kontenjan, eşik, kriter, ücret, tarih → DB'de etkinlik ayarı.
- Mükerrerlik DB seviyesinde `@@unique` ile engellenir.
- Gizli anahtar sadece `.env`; `.env.example` güncel tutulur.

## Çalışma şekli (token tasarrufu)
- Küçük, tek amaçlı commit'ler (Conventional Commits: feat/fix/chore/docs/test).
- Yeni kod için test yaz; yalnızca başarısız testleri tekrar koş.
- Kontroller: `npm run typecheck && npm run lint && npm test`.
- Gereksiz dosya okuma yok; şema için `prisma/schema.prisma`, kurallar için bu dosya.
- Sadece sentetik veri.
