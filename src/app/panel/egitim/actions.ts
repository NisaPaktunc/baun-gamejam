"use server";
import { revalidatePath } from "next/cache";
import QRCode from "qrcode";
import { z } from "zod";
import { env } from "@/lib/env";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { toSafeError } from "@/lib/errors";
import { createQrCode, markAttendance } from "@/modules/training/attendance.service";

/** QR kodu üretir; kod yalnızca QR içinde taşınır, sunucuda özeti saklanır. */
export async function qrAction(sessionId: string): Promise<{ dataUrl?: string; expiresAt?: string; error?: string }> {
  try {
    const { code, expiresAt } = await createQrCode(await getPrincipal(), z.string().cuid().parse(sessionId));
    const url = `${env.APP_URL}/yoklama?kod=${encodeURIComponent(code)}`;
    return { dataUrl: await QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#0a0714", light: "#f4f1ff" } }), expiresAt: expiresAt.toISOString() };
  } catch (e) {
    return { error: toSafeError(e).message };
  }
}

export async function markAction(_: ActionState, fd: FormData) {
  const get = (k: string) => (typeof fd.get(k) === "string" && fd.get(k) !== "" ? (fd.get(k) as string) : undefined);
  const r = await runAction(async () => { await markAttendance(await getPrincipal(), { sessionId: get("sessionId"), userId: get("userId"), status: get("status"), reason: get("reason") }); });
  revalidatePath("/panel/egitim", "layout");
  return r;
}
