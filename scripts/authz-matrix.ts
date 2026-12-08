// Yetki matrisini üretir: npx tsx scripts/authz-matrix.ts > docs/authorization-matrix.md
import { ROLE_PERMISSIONS, type Permission } from "../src/lib/authz";

const roles = Object.keys(ROLE_PERMISSIONS) as (keyof typeof ROLE_PERMISSIONS)[];
const perms = [...new Set(Object.values(ROLE_PERMISSIONS).flat())].sort() as Permission[];
const lines = [
  "# Yetki matrisi",
  "",
  "`src/lib/authz.ts` içindeki `ROLE_PERMISSIONS` tablosundan üretilir. SYSTEM_ADMIN global; diğer roller etkinlik bazlıdır (RoleAssignment.eventId).",
  "Kaynak sahipliği (ör. eğitmen yalnız kendi hakedişi, jüri yalnız kendi puanı) servis katmanında ayrıca kontrol edilir.",
  "",
  `| İzin | ${roles.join(" | ")} |`,
  `|---|${roles.map(() => ":-:").join("|")}|`,
  ...perms.map((p) => `| \`${p}\` | ${roles.map((r) => (ROLE_PERMISSIONS[r].includes(p) ? "✓" : "")).join(" | ")} |`),
  "",
];
process.stdout.write(lines.join("\n"));
