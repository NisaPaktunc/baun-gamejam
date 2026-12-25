-- E-postayı etkinliğe bağla: doğru etkinliğin şablonu kullanılsın, organizatör gönderim durumunu görebilsin.
ALTER TABLE "EmailOutbox" ADD COLUMN "eventId" TEXT;
CREATE INDEX "EmailOutbox_eventId_createdAt_idx" ON "EmailOutbox"("eventId", "createdAt");

-- Var olmayan sayfalara giden eski bildirim bağlantıları.
UPDATE "Notification" SET "link" = CASE
  WHEN "link" = '/basvurularim' THEN '/panel/basvurularim'
  WHEN "link" = '/takimim' THEN '/panel/takim'
  WHEN "link" = '/juri' THEN '/panel/juri'
  WHEN "link" = '/destek' THEN '/panel/egitim'
  WHEN "link" = '/egitimler' THEN '/panel/kamp'
  ELSE '/panel/bildirimler' END
WHERE "link" IN ('/basvurularim', '/takimim', '/juri', '/destek', '/egitimler') OR "link" LIKE '/duyurular/%';
