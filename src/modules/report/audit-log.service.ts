import { z } from "zod";
import { db } from "@/lib/db";
import { trDate } from "@/lib/form";
import { authorize, type Principal } from "@/lib/authz";

/** Yönetici ekranındaki işlem türleri; önek AuditLog.action alanına uygulanır. */
export const AUDIT_GROUPS = {
  hesap: { label: "Giriş ve hesaplar", prefixes: ["auth.", "user."] },
  rol: { label: "Roller", prefixes: ["role."] },
  etkinlik: { label: "Etkinlik ve tema", prefixes: ["event.", "theme."] },
  basvuru: { label: "Başvuru ve davet", prefixes: ["application.", "invitation."] },
  hakedis: { label: "Eğitmen ücretleri", prefixes: ["payout."] },
} as const;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const filterSchema = z.object({
  group: z.enum(Object.keys(AUDIT_GROUPS) as [keyof typeof AUDIT_GROUPS]).optional().catch(undefined),
  event: z.union([z.literal("genel"), z.string().cuid()]).optional().catch(undefined),
  from: day.optional().catch(undefined),
  to: day.optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});
const PAGE = 50;

/** Sistem geneli denetim kaydı: giriş, şifre ve rol işlemleri dahil. Yalnızca sistem yöneticisi. */
export async function systemAuditLog(p: Principal | null, input: unknown) {
  authorize(p, "system.manage");
  const f = filterSchema.parse(input);
  const end = trDate(f.to);
  const where = {
    ...(f.group && { OR: AUDIT_GROUPS[f.group].prefixes.map((x) => ({ action: { startsWith: x } })) }),
    ...(f.event && { eventId: f.event === "genel" ? null : f.event }),
    createdAt: { gte: trDate(f.from), lt: end && new Date(end.getTime() + 86400_000) },
  };
  const [total, events] = await Promise.all([db.auditLog.count({ where }), db.event.findMany({ orderBy: { year: "desc" }, select: { id: true, name: true } })]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const page = Math.min(f.page, pages);
  const rows = await db.auditLog.findMany({
    where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * PAGE, take: PAGE,
    select: { id: true, actorId: true, eventId: true, action: true, createdAt: true, meta: true },
  });
  const actors = await db.user.findMany({ where: { id: { in: rows.map((r) => r.actorId).filter((x): x is string => !!x) } }, select: { id: true, fullName: true } });
  const actor = new Map(actors.map((a) => [a.id, a.fullName]));
  const event = new Map(events.map((e) => [e.id, e.name]));
  return {
    total, page, pages, events,
    rows: rows.map((r) => ({ ...r, actor: r.actorId ? actor.get(r.actorId) ?? "—" : "Sistem", event: r.eventId ? event.get(r.eventId) ?? "—" : "—" })),
  };
}
