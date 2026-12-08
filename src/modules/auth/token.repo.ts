import type { Prisma, TokenType } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/crypto";
import { AUTH } from "./auth.config";

type Tx = Prisma.TransactionClient;

/** Yeni token üretir; aynı türdeki eski kullanılmamış token'ları geçersiz kılar. */
export async function issueToken(userId: string, type: TokenType, tx: Tx = db) {
  await tx.oneTimeToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } });
  const token = randomToken();
  await tx.oneTimeToken.create({
    data: { userId, type, tokenHash: sha256(token), expiresAt: new Date(Date.now() + AUTH.tokenTtlMs[type]) },
  });
  return token;
}

/**
 * Token'ı atomik olarak tüketir (koşullu UPDATE): eş zamanlı iki istekten yalnızca biri başarılı olur.
 * Geçersiz/süresi dolmuş/kullanılmış ise null döner.
 */
export async function consumeToken(token: string, type: TokenType, tx: Tx = db) {
  const tokenHash = sha256(token);
  const r = await tx.oneTimeToken.updateMany({
    where: { tokenHash, type, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (r.count !== 1) return null;
  return tx.oneTimeToken.findUnique({ where: { tokenHash }, select: { userId: true } });
}
