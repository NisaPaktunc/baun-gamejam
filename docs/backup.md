# Yedekleme ve geri yükleme

## Kapsam

Üretimde dosyalar da veritabanında tutulur (`STORAGE_DRIVER=db`, `StoredBlob` tablosu); bu nedenle veritabanı yedeği transkriptleri, görselleri ve oyun paketlerini de içerir. Yerel disk kullanılan kurulumda `STORAGE_DIR` dizini ayrıca kopyalanmalıdır. Dosyaların bütünlüğü `FileObject.sha256` ile denetlenebilir.

## Yedek alma

**Otomatik:** Yönetilen PostgreSQL (Neon) belirli bir ana geri dönme (point-in-time restore) sunar. Saklama süresi plana bağlıdır; Neon panelinden kontrol edilmelidir.

**Elle:**
```bash
# Prisma'nın "?schema=public" parametresini pg_dump tanımaz; adresten çıkarın.
# Neon'da havuzsuz bağlantıyı (DATABASE_URL_UNPOOLED) kullanın.
pg_dump --format=custom --no-owner "${DATABASE_URL%%\?schema=*}" > yedek-$(date +%F).dump
```
`pg_dump` sürümü sunucununkinden eski olmamalıdır.

Yedek dosyaları kişisel veri içerir: şifreli saklanmalı ve yalnızca sistem yöneticisi erişebilmelidir.

## Geri yükleme (boş veritabanına)

```bash
pg_restore --no-owner --clean --if-exists -d "$HEDEF_VERITABANI" yedek-2026-12-26.dump
DATABASE_URL="$HEDEF_VERITABANI" npx prisma migrate status   # "Database schema is up to date!" beklenir
```
Ardından uygulamanın `DATABASE_URL` değeri yeni veritabanına çevrilir.

## Geri yükleme denemesi

26 Aralık 2026'da yerel PostgreSQL 16 üzerinde, dosyaları da veritabanında tutan demo verisiyle yapıldı:

| Adım | Sonuç |
|---|---|
| `pg_dump` ile yedek | Başarılı, 0,4 MB |
| Boş veritabanına `pg_restore` | Hatasız |
| `prisma migrate status` | 10 migrasyon, şema güncel |
| İki veritabanının karşılaştırılması (satır sayısı ve içerik özeti) | 72 tablo (migrasyon geçmişi dahil) ve 510 satır birebir aynı |

Canlı (Neon) veritabanından geri yükleme denenmedi. Gerçek kullanımda her etkinlikten önce ayrı bir veritabanına deneme yapılması önerilir.
