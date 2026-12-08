# Yedekleme ve geri yükleme

## Veritabanı

**Otomatik:** Yönetilen PostgreSQL (Neon) zaman noktasına geri yükleme (PITR) sağlar; üretimde en az 7 günlük saklama açık tutulur.

**Manuel yedek:**
```bash
pg_dump --format=custom --no-owner "$DATABASE_URL" > yedek-$(date +%F).dump
```

**Geri yükleme (boş veritabanına):**
```bash
pg_restore --no-owner --clean --if-exists -d "$HEDEF_DATABASE_URL" yedek-2026-12-08.dump
npx prisma migrate status   # migrasyon geçmişinin uyumunu doğrula
```

Yedek dosyaları kişisel veri içerir: şifreli depolanmalı ve erişim yalnız sistem yöneticisiyle sınırlanmalıdır.

## Dosyalar

`STORAGE_DIR` (veya üretimde S3 uyumlu bucket) günlük olarak ayrı bir konuma kopyalanır. Dosya kayıtları `FileObject.sha256` ile bütünlük kontrolü yapılabilir.

## Geri yükleme testi

Her dönem başında yedek, ayrı bir test veritabanına geri yüklenir ve `npm test` çalıştırılır.
