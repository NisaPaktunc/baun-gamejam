import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { AppError } from "@/lib/errors";
import { authorize, type Principal } from "@/lib/authz";
import { mailConfigured } from "./mailer";
import { requeueFailed } from "./outbox-worker";
import { DEFAULT_TEMPLATES, TEMPLATE_FIELDS } from "./templates";

/** Etkinliğin e-posta kuyruğu: sayılar ve son hatalar. Alıcı adresi maskelenir. */
export async function outboxStatus(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  const [groups, failed] = await Promise.all([
    db.emailOutbox.groupBy({ by: ["status"], where: { eventId }, _count: true }),
    db.emailOutbox.findMany({ where: { eventId, lastError: { not: null }, status: { not: "SENT" } }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, toEmail: true, templateKey: true, attempts: true, lastError: true, status: true } }),
  ]);
  const n = (s: string) => groups.find((g) => g.status === s)?._count ?? 0;
  return {
    configured: mailConfigured(), sent: n("SENT"), pending: n("PENDING"), failed: n("FAILED"),
    errors: failed.map((f) => ({ ...f, toEmail: f.toEmail.replace(/^(.{2}).*(@.*)$/, "$1…$2") })),
  };
}

export async function retryFailedEmails(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  const { count } = await requeueFailed(eventId);
  await audit({ actorId: p.id, eventId, action: "email.retry", entity: "EmailOutbox", meta: { count } });
  return count;
}

/** Etkinliğin düzenlenebilir e-posta şablonları; özelleştirilmemişse varsayılan metin döner. */
export async function emailTemplates(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  const rows = await db.emailTemplate.findMany({ where: { eventId } });
  return Object.entries(TEMPLATE_FIELDS).map(([key, fields]) => {
    const own = rows.find((r) => r.key === key);
    return { key, fields, subject: own?.subject ?? DEFAULT_TEMPLATES[key].subject, body: own?.body ?? DEFAULT_TEMPLATES[key].body, custom: !!own };
  });
}

const templateSchema = z.object({
  eventId: z.string().cuid(),
  key: z.string().refine((k) => k in TEMPLATE_FIELDS, "Bilinmeyen şablon"),
  subject: z.string().trim().min(3).max(200),
  body: z.string().trim().min(10).max(5000),
});

/** Kabul e-postasında bağlantı ve son tarih zorunludur: yoksa öğrenci katılımını onaylayamaz. */
const REQUIRED: Record<string, string[]> = { "application.accepted": ["url", "deadline"], "staff.invited": ["url"], announcement: ["body"], reminder: ["body"] };

export async function saveEmailTemplate(p: Principal | null, input: unknown) {
  const { eventId, key, ...d } = templateSchema.parse(input);
  authorize(p, "event.manage", eventId);
  const used = [...`${d.subject} ${d.body}`.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
  const unknown = used.find((f) => !TEMPLATE_FIELDS[key].includes(f));
  if (unknown) throw new AppError("VALIDATION", `{{${unknown}}} bu şablonda kullanılamaz.`);
  const missing = (REQUIRED[key] ?? []).find((f) => !d.body.includes(`{{${f}}}`));
  if (missing) throw new AppError("VALIDATION", `Metinde {{${missing}}} bulunmalı.`);
  await db.$transaction(async (tx) => {
    await tx.emailTemplate.upsert({ where: { eventId_key: { eventId, key } }, create: { eventId, key, ...d }, update: d });
    await audit({ actorId: p.id, eventId, action: "email.template", entity: "EmailTemplate", entityId: key }, tx);
  });
}

export async function resetEmailTemplate(p: Principal | null, eventId: string, key: string) {
  authorize(p, "event.manage", eventId);
  await db.$transaction(async (tx) => {
    await tx.emailTemplate.deleteMany({ where: { eventId, key } });
    await audit({ actorId: p.id, eventId, action: "email.template_reset", entity: "EmailTemplate", entityId: key }, tx);
  });
}
