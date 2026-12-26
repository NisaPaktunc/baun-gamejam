import { createHmac } from "node:crypto";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";

/**
 * Girişsiz başvuranın kişisel takip bağlantısı. İmza yalnızca o başvuruya bağlıdır; tahmin edilemez ve
 * her e-postada aynı kalır, bu yüzden eski e-postadaki bağlantı da çalışır. Oturum açmaz.
 */
const sign = (id: string) => createHmac("sha256", env.SESSION_SECRET).update(`application-track:${id}`).digest("base64url");

export const trackToken = (applicationId: string) => `${applicationId}.${sign(applicationId)}`;

export function applicationIdFromTrackToken(token: string) {
  const [id, sig, rest] = token.split(".");
  return id && sig && rest === undefined && safeEqual(sig, sign(id)) ? id : null;
}

/** Başvuru durumunun görüleceği adres: hesabı olan panele, olmayan kişisel bağlantısına gider. */
export const statusUrl = (applicationId: string, hasAccount: boolean) =>
  hasAccount ? `${env.APP_URL}/panel/basvurularim` : `${env.APP_URL}/basvuru-takip?kod=${encodeURIComponent(trackToken(applicationId))}`;
