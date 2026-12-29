import { db } from "@/lib/db";
import { createMailer, type Mailer } from "./mailer";
import { DEFAULT_TEMPLATES, render } from "./templates";

const MAX_ATTEMPTS = 5;
/** Sentetik demo hesapları (prisma/seed.ts) gerçek posta kutusu değildir. */
const DEMO_PREFIX = "demo-";

/**
 * Kuyruktaki e-postaları gönderir. FOR UPDATE SKIP LOCKED: paralel worker'lar aynı e-postayı iki kez almaz.
 * Hata: üstel geri çekilme ile yeniden denenir, 5 denemeden sonra FAILED (panelden yeniden kuyruğa alınabilir).
 */
export async function processOutbox(mailer: Mailer | null = createMailer(), batch = 20) {
  // Üretimde SMTP tanımlı değilse e-postalar "gönderildi" sayılmaz; tanımlanana kadar kuyrukta bekler.
  if (!mailer) return { sent: 0, failed: 0 };
  // Demo adreslerine gönderilirse sunucu "böyle bir kullanıcı yok" iadesiyle dolar; kuyruktan düşürülür.
  await db.emailOutbox.deleteMany({ where: { status: "PENDING", toEmail: { startsWith: DEMO_PREFIX } } });
  const jobs = await db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "EmailOutbox" WHERE status = 'PENDING' AND "sendAfter" <= now()
      ORDER BY "createdAt" LIMIT ${batch} FOR UPDATE SKIP LOCKED`;
    const ids = rows.map((r) => r.id);
    // Kilitli satırları "işleniyor" olarak işaretlemek için sendAfter ileri alınır (worker çökerse 5 dk sonra tekrar alınır).
    await tx.emailOutbox.updateMany({ where: { id: { in: ids } }, data: { sendAfter: new Date(Date.now() + 5 * 60_000) } });
    return tx.emailOutbox.findMany({ where: { id: { in: ids } } });
  });
  let sent = 0, failed = 0;
  for (const j of jobs) {
    try {
      const custom = await db.emailTemplate.findFirst({ where: { key: j.templateKey, OR: [{ eventId: null }, ...(j.eventId ? [{ eventId: j.eventId }] : [])] }, orderBy: { eventId: { sort: "desc", nulls: "last" } } });
      const tpl = custom ?? DEFAULT_TEMPLATES[j.templateKey];
      if (!tpl) throw new Error(`template ${j.templateKey} missing`);
      await mailer.send({ to: j.toEmail, ...render(tpl, j.payload as Record<string, unknown>) });
      await db.emailOutbox.update({ where: { id: j.id }, data: { status: "SENT", sentAt: new Date(), attempts: { increment: 1 }, lastError: null } });
      sent++;
    } catch (e) {
      const attempts = j.attempts + 1;
      await db.emailOutbox.update({
        where: { id: j.id },
        data: {
          attempts,
          status: attempts >= MAX_ATTEMPTS ? "FAILED" : "PENDING",
          sendAfter: new Date(Date.now() + 2 ** attempts * 60_000),
          lastError: (e instanceof Error ? e.message : "error").slice(0, 300),
        },
      });
      failed++;
    }
  }
  return { sent, failed };
}

/** Etkinliğin başarısız e-postalarını yeniden kuyruğa alır (yetkiyi çağıran servis kontrol eder). */
export const requeueFailed = (eventId: string) =>
  db.emailOutbox.updateMany({ where: { eventId, status: "FAILED" }, data: { status: "PENDING", attempts: 0, sendAfter: new Date() } });
