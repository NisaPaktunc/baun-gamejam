"use server";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { saveMyAvatar } from "@/modules/avatar/avatar.service";

export async function saveAvatarAction(input: unknown): Promise<ActionState> {
  return runAction(async () => { await saveMyAvatar(await getPrincipal(), input); });
}
