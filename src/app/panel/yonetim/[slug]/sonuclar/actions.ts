"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { num, str } from "@/lib/form";
import { addAwardCategory, assignAward } from "@/modules/jury/jury.service";
import { publishGame } from "@/modules/jam/game.service";
import { revokeCertificate } from "@/modules/certificate/certificate.service";

const act = (fn: (fd: FormData) => Promise<unknown>) => async (_: ActionState, fd: FormData) => {
  const r = await runAction(async () => { await fn(fd); });
  revalidatePath("/", "layout");
  return r;
};

export const awardAction = act(async (fd) => assignAward(await getPrincipal(), { categoryId: str(fd, "categoryId"), gameId: str(fd, "gameId"), rank: num(fd, "rank") }));
export const awardCategoryAction = act(async (fd) => addAwardCategory(await getPrincipal(), z.string().cuid().parse(str(fd, "eventId")), str(fd, "name") ?? ""));
export const publishAction = act(async (fd) => publishGame(await getPrincipal(), z.string().cuid().parse(str(fd, "gameId"))));
export const revokeAction = act(async (fd) => revokeCertificate(await getPrincipal(), z.string().cuid().parse(str(fd, "certificateId")), z.string().trim().min(5, "Gerekçe en az 5 karakter").max(300).parse(str(fd, "reason") ?? "")));
