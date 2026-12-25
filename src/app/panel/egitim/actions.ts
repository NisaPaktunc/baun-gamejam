"use server";
import { revalidatePath } from "next/cache";
import QRCode from "qrcode";
import { z } from "zod";
import { env } from "@/lib/env";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { toSafeError } from "@/lib/errors";
import { createQrCode, markAttendance, sendAttendanceWarnings } from "@/modules/training/attendance.service";
import { uploadOne } from "@/modules/files/form-upload";
import { addMaterial, answerQuestion, removeMaterial } from "@/modules/training/training.service";

/** QR kodu üretir; kod yalnızca QR içinde taşınır, sunucuda özeti saklanır. */
export async function qrAction(sessionId: string): Promise<{ dataUrl?: string; url?: string; expiresAt?: string; error?: string }> {
  try {
    const { code, expiresAt } = await createQrCode(await getPrincipal(), z.string().cuid().parse(sessionId));
    const url = `${env.APP_URL}/yoklama?kod=${encodeURIComponent(code)}`;
    return { dataUrl: await QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#0a0714", light: "#f4f1ff" } }), url, expiresAt: expiresAt.toISOString() };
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

const act = (fn: (fd: FormData) => Promise<unknown>) => async (_: ActionState, fd: FormData): Promise<ActionState> => {
  const r = await runAction(async () => { await fn(fd); });
  revalidatePath("/panel", "layout");
  return r;
};
const get = (fd: FormData, k: string) => (typeof fd.get(k) === "string" && fd.get(k) !== "" ? (fd.get(k) as string).trim() : undefined);

export const materialAction = act(async (fd) => {
  const p = await getPrincipal();
  const url = get(fd, "url");
  await addMaterial(p, { sessionId: get(fd, "sessionId"), title: get(fd, "title"), kind: get(fd, "kind"), url, fileId: url ? undefined : await uploadOne(p, fd, "file", "material") });
});
export const removeMaterialAction = act(async (fd) => removeMaterial(await getPrincipal(), z.string().cuid().parse(get(fd, "materialId"))));
export const answerAction = act(async (fd) => answerQuestion(await getPrincipal(), { questionId: get(fd, "questionId"), answer: get(fd, "answer") }));
export async function warningsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let n = 0;
  const r = await runAction(async () => { n = (await sendAttendanceWarnings(await getPrincipal(), z.string().cuid().parse(get(fd, "eventId")))).length; });
  return r?.ok ? { ok: true, fieldErrors: { info: `${n} katılımcıya devam uyarısı gönderildi.` } } : r;
}
