import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

type Tx = Prisma.TransactionClient;

export interface AuditEntry {
  actorId?: string | null;
  eventId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  /** Kişisel/gizli veri koyma: yalnızca id'ler ve durum değişiklikleri. */
  meta?: Prisma.InputJsonValue;
  ip?: string | null;
}

export const audit = (entry: AuditEntry, tx: Tx = db) => tx.auditLog.create({ data: entry });
