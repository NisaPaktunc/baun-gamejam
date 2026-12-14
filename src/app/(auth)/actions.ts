"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { runAction, type ActionState } from "@/lib/action";
import { clearSessionCookie, getCurrentUser, getSessionToken, requestMeta, setSessionCookie } from "@/lib/auth/current";
import * as auth from "@/modules/auth/auth.service";
import { revokeSession } from "@/modules/auth/session.repo";

const form = (fd: FormData) => Object.fromEntries(fd);

/** Yalnızca site içi göreli yollara dönülür (açık yönlendirme yok). */
const safeNext = (v: string | null | undefined) => (typeof v === "string" && /^\/(?![/\\])[\w\-./?=&%]*$/.test(v) ? v : "/panel");
/** Giriş sayfasının ?sonra= parametresi (ör. QR yoklama bağlantısı); yalnızca aynı sitenin göreli yolu kabul edilir. */
async function nextFromReferer() {
  try { return new URL((await headers()).get("referer") ?? "").searchParams.get("sonra"); } catch { return null; }
}

export async function loginAction(_: ActionState, fd: FormData) {
  let mustChange = false;
  const next = safeNext(await nextFromReferer());
  const r = await runAction(async () => {
    const { token, mustChangePassword } = await auth.login(form(fd), await requestMeta());
    await setSessionCookie(token);
    mustChange = mustChangePassword;
  });
  if (r?.error) return r;
  redirect(mustChange ? "/sifre-degistir" : next);
}

export async function forgotAction(_: ActionState, fd: FormData) {
  return runAction(async () => {
    await auth.requestPasswordReset(form(fd), await requestMeta());
  });
}

export async function resetAction(_: ActionState, fd: FormData) {
  const type = fd.get("type") === "ACTIVATION" ? "ACTIVATION" : "PASSWORD_RESET";
  const r = await runAction(async () => {
    await auth.resetPassword({ token: fd.get("token"), password: fd.get("password") }, await requestMeta(), type);
  });
  if (r?.error) return r;
  redirect("/giris?durum=sifre-guncellendi");
}

export async function changePasswordAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => {
    const s = await getCurrentUser();
    if (!s) redirect("/giris");
    const { token } = await auth.changePassword(s.user.id, form(fd), await requestMeta());
    await setSessionCookie(token);
  });
  if (r?.error) return r;
  redirect("/panel");
}

export async function logoutAction() {
  const token = await getSessionToken();
  if (token) await revokeSession(token);
  await clearSessionCookie();
  redirect("/giris");
}
