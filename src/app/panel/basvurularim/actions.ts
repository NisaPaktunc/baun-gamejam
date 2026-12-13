"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { respondInvitation } from "@/modules/application/application.service";

export async function respondAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const r = await runAction(async () => {
    const { applicationId, accept } = z.object({ applicationId: z.string().cuid(), accept: z.enum(["1", "0"]) }).parse(Object.fromEntries(fd));
    await respondInvitation(await getPrincipal(), applicationId, accept === "1");
  });
  revalidatePath("/panel/basvurularim");
  return r;
}
