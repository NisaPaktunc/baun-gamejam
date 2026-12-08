import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** URL-güvenli, 256 bit rastgele token. */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

/** Token'lar DB'de yalnızca SHA-256 özeti olarak saklanır. */
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
