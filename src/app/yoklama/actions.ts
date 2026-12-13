"use server";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { checkInWithQr } from "@/modules/training/attendance.service";

export async function checkInAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let late = false;
  const r = await runAction(async () => { late = (await checkInWithQr(await getPrincipal(), { code: fd.get("code") })).status === "LATE"; });
  return r?.ok ? { ok: true, fieldErrors: { info: late ? "Yoklaman alındı (geç)." : "Yoklaman alındı. İyi dersler!" } } : r;
}
