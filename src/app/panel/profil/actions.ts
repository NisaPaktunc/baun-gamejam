"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { getCurrentUser, getPrincipal } from "@/lib/auth/current";
import { str } from "@/lib/form";
import { updateOwnProfile } from "@/modules/users/users.service";
import { revokeOtherSessions } from "@/modules/auth/session.repo";
import { markRead } from "@/modules/notify/notifications";

export async function profileAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await updateOwnProfile(await getPrincipal(), { fullName: str(fd, "fullName"), phone: str(fd, "phone") ?? "", bio: str(fd, "bio") }); });
  revalidatePath("/panel", "layout");
  return r;
}

export async function closeSessionsAction(): Promise<ActionState> {
  let n = 0;
  const r = await runAction(async () => {
    const s = await getCurrentUser();
    if (s) n = (await revokeOtherSessions(s.user.id, s.sessionId)).count;
  });
  revalidatePath("/panel/profil");
  return r?.ok ? { ok: true, fieldErrors: { info: `${n} oturum kapatıldı.` } } : r;
}

export async function readAllAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await markRead(await getPrincipal(), z.array(z.string().cuid()).max(100).parse(fd.getAll("id"))); });
  revalidatePath("/panel", "layout");
  return r;
}
