// prisma/schema.prisma'dan Mermaid ER diyagramı üretir: node scripts/erd.mjs > docs/er-diagram.md
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
const models = [...src.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, name, body]) => ({ name, body }));
const names = new Set(models.map((m) => m.name));
const out = ["# ER Diyagramı", "", "Otomatik üretilir: `node scripts/erd.mjs > docs/er-diagram.md`", "", "```mermaid", "erDiagram"];
for (const { name, body } of models) {
  const cols = [];
  for (const line of body.split("\n")) {
    const m = line.trim().match(/^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/);
    if (!m || m[1].startsWith("@@")) continue;
    const [, field, type, list, opt, attrs] = m;
    if (names.has(type)) {
      const fk = attrs.match(/fields: \[(\w+)/);
      if (fk) out.push(`  ${type} ||--o{ ${name} : "${field}"`);
      continue;
    }
    const key = attrs.includes("@id") ? " PK" : attrs.includes("@unique") ? " UK" : /Id$/.test(field) ? " FK" : "";
    cols.push(`    ${type}${list ? "_list" : ""} ${field}${key}${opt ? ' "nullable"' : ""}`);
  }
  out.push(`  ${name} {`, ...cols, "  }");
}
out.push("```", "");
process.stdout.write(out.join("\n"));
