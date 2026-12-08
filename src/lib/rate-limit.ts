import { db } from "./db";
import { AppError } from "./errors";

/**
 * Sabit pencere sayacı; tek atomik UPSERT ile eş zamanlı isteklerde de doğru sayar.
 * Limit aşılırsa RATE_LIMITED fırlatır.
 */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
    VALUES (${key}, 1, now() + make_interval(secs => ${windowSec}))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimitBucket"."resetAt" < now() THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" < now() THEN now() + make_interval(secs => ${windowSec}) ELSE "RateLimitBucket"."resetAt" END
    RETURNING "count"`;
  if (rows[0].count > limit) throw new AppError("RATE_LIMITED", "Çok fazla deneme. Lütfen daha sonra tekrar deneyin.");
}
