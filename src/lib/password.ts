import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";

// OWASP önerisi: Argon2id, m=19 MiB, t=2, p=1
const opts = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (plain: string) => hash(plain, opts);
export const verifyPassword = (digest: string, plain: string) => verify(digest, plain).catch(() => false);

/** Zamanlama saldırısına karşı: kullanıcı yoksa da aynı maliyette doğrulama yapılır. */
let dummy: Promise<string> | undefined;
export const dummyVerify = async (plain: string) => {
  dummy ??= hashPassword("timing-equalizer-not-a-real-password");
  await verifyPassword(await dummy, plain);
  return false;
};

export const passwordSchema = z
  .string()
  .min(10, "Şifre en az 10 karakter olmalı")
  .max(128)
  .regex(/[a-zA-ZçğıöşüÇĞİÖŞÜ]/, "En az bir harf içermeli")
  .regex(/\d/, "En az bir rakam içermeli");
