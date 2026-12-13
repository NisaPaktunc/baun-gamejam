-- Varsayılan ilerleme ayarı (yönetici DB'den değiştirebilir)
INSERT INTO "ProgressionConfig" ("id", "levelThresholds", "titles")
VALUES (1, ARRAY[0, 50, 120, 200, 300, 420, 560, 720, 900, 1100],
        '{"1": "Beginner", "3": "Apprentice", "5": "Creator", "8": "Architect", "10": "Game Master"}'::jsonb)
ON CONFLICT ("id") DO NOTHING;

-- Kilitli kozmetikler: tabloda olmayan parçalar seviye 1'den açıktır
INSERT INTO "CosmeticUnlock" ("itemKey", "requiredLevel") VALUES
  ('shoes:hightops', 3), ('accessory:backpack', 3),
  ('hair:mohawk', 5), ('top:techsuit', 5), ('accessory:visor', 5),
  ('hair:flame', 10), ('top:legend', 10), ('shoes:hover', 10), ('accessory:crown', 10)
ON CONFLICT ("itemKey") DO NOTHING;
