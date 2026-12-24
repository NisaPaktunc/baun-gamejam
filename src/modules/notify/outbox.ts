import { after } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { processOutbox } from "./outbox-worker";

const scheduled = new WeakSet<object>();

/** Yanıt gönderildikten sonra kuyruğu işler; istek dışında (cron, seed, test) çağrılırsa zamanlanmış işe bırakır. */
function deliverAfterResponse(tx: object) {
  if (scheduled.has(tx)) return; // aynı transaction'daki toplu e-postalar için tek işleyici yeter
  try {
    after(async () => {
      for (let i = 0; i < 10; i++) if (!(await processOutbox()).sent) break;
    });
    if (tx !== db) scheduled.add(tx);
  } catch { /* istek bağlamı yok */ }
}

/** E-postayı iş kaydıyla aynı transaction'da kuyruğa yazar; gönderim hatası işi geri almaz. */
export const enqueueEmail = (
  toEmail: string,
  templateKey: string,
  payload: Prisma.InputJsonValue,
  tx: Prisma.TransactionClient = db,
  eventId: string | null = null,
) => {
  deliverAfterResponse(tx);
  return tx.emailOutbox.create({ data: { toEmail, templateKey, payload, eventId } });
};
