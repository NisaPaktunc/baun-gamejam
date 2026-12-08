import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { loadPrincipal } from "@/lib/authz";
import { validateSession } from "@/modules/auth/session.repo";
import type { RequestMeta } from "@/modules/auth/auth.service";

export const SESSION_COOKIE = env.NODE_ENV === "production" ? "__Host-sid" : "sid";

export async function setSessionCookie(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 3600,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function getCurrentUser() {
  const token = await getSessionToken();
  return token ? validateSession(token) : null;
}

export async function getPrincipal() {
  const s = await getCurrentUser();
  return s ? loadPrincipal(s.user.id) : null;
}

/** Korunan sayfalar için: giriş yoksa yönlendirir, zorunlu şifre değişikliğini uygular. */
export async function requireUserPage(opts: { allowMustChange?: boolean } = {}) {
  const s = await getCurrentUser();
  if (!s) redirect("/giris");
  if (s.user.mustChangePassword && !opts.allowMustChange) redirect("/sifre-degistir");
  return s.user;
}

export async function requestMeta(): Promise<RequestMeta> {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip"), userAgent: h.get("user-agent") };
}
