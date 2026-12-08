import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

/** E-postayı iş kaydıyla aynı transaction'da kuyruğa yazar; gönderim worker'ı ayrıca yapar (Faz 4). */
export const enqueueEmail = (
  toEmail: string,
  templateKey: string,
  payload: Prisma.InputJsonValue,
  tx: Prisma.TransactionClient = db,
) => tx.emailOutbox.create({ data: { toEmail, templateKey, payload } });
