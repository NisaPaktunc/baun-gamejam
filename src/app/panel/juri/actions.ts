"use server";
import { revalidatePath } from "next/cache";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { saveEvaluation } from "@/modules/jury/jury.service";

export async function evaluateAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const submit = fd.get("intent") === "submit";
  const r = await runAction(async () => {
    const scores = [...fd.entries()].filter(([k, v]) => k.startsWith("c.") && typeof v === "string" && v !== "").map(([k, v]) => ({ criterionId: k.slice(2), score: Number(v) }));
    const feedback = typeof fd.get("feedback") === "string" ? (fd.get("feedback") as string) : undefined;
    await saveEvaluation(await getPrincipal(), { gameId: fd.get("gameId"), scores, feedback, submit });
  });
  revalidatePath("/panel/juri");
  return r?.ok ? { ok: true, fieldErrors: { info: submit ? "Değerlendirme gönderildi ve kilitlendi." : "Taslak kaydedildi." } } : r;
}
