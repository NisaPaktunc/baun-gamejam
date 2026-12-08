-- Tekil ayar satırı ve makul değerler
ALTER TABLE "ProgressionConfig" ADD CONSTRAINT "ProgressionConfig_singleton" CHECK ("id" = 1);
ALTER TABLE "CosmeticUnlock" ADD CONSTRAINT "CosmeticUnlock_level_check" CHECK ("requiredLevel" >= 1);
