/** Güvenlik parametreleri (etkinlik kuralı değil; sistem politikası). */
export const AUTH = {
  sessionTtlMs: 7 * 24 * 3600_000,
  sessionIdleMs: 24 * 3600_000,
  tokenTtlMs: { EMAIL_VERIFY: 24 * 3600_000, PASSWORD_RESET: 30 * 60_000, ACTIVATION: 72 * 3600_000, TEMP_PASSWORD: 72 * 3600_000 },
  maxFailedLogins: 5,
  lockMs: 15 * 60_000,
  loginRate: { limit: 10, windowSec: 15 * 60 },
  resetRate: { limit: 3, windowSec: 60 * 60 },
} as const;
