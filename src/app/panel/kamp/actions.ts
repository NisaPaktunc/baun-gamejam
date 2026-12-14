"use server";
import { revalidatePath } from "next/cache";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { num, str } from "@/lib/form";
import { askQuestion, submitFeedback } from "@/modules/training/training.service";
import { saveCreativeInputs } from "@/modules/team/creative.service";

const act = (fn: (fd: FormData) => Promise<unknown>) => async (_: ActionState, fd: FormData) => {
  const r = await runAction(async () => { await fn(fd); });
  revalidatePath("/panel", "layout");
  return r;
};

export const questionAction = act(async (fd) => askQuestion(await getPrincipal(), { sessionId: str(fd, "sessionId"), body: str(fd, "body") }));
export const feedbackAction = act(async (fd) => submitFeedback(await getPrincipal(), { sessionId: str(fd, "sessionId"), rating: num(fd, "rating"), comment: str(fd, "comment") }));
/** Girdi adları "kind.index" biçiminde; tür/sayı kuralı etkinlik ayarından sunucuda kontrol edilir. */
export const creativeAction = act(async (fd) => saveCreativeInputs(await getPrincipal(), {
  eventId: str(fd, "eventId"),
  inputs: [...fd.entries()].filter(([k, v]) => /^(concept|color|sentence)\.\d$/.test(k) && typeof v === "string" && v.trim() !== "")
    .map(([k, v]) => ({ kind: k.split(".")[0], index: Number(k.split(".")[1]), value: String(v).trim() })),
}));
