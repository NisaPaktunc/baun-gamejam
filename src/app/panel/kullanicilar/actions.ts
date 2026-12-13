"use server";
import { revalidatePath } from "next/cache";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { assignRole, revokeRole, setUserActive } from "@/modules/users/users.service";

const s = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" && v !== "" ? v : null; };

export async function roleAction(_: ActionState, fd: FormData) {
  const input = { userId: s(fd, "userId"), role: s(fd, "role"), eventId: s(fd, "eventId") };
  const r = await runAction(async () => { await (fd.get("op") === "revoke" ? revokeRole : assignRole)(await getPrincipal(), input); });
  revalidatePath("/panel/kullanicilar"); return r;
}
export async function activeAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await setUserActive(await getPrincipal(), { userId: s(fd, "userId"), active: fd.get("active") === "1" }); });
  revalidatePath("/panel/kullanicilar"); return r;
}
