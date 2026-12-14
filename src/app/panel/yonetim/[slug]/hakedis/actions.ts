"use server";
import { revalidatePath } from "next/cache";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { num, str } from "@/lib/form";
import { approveDuration, correctPayout, setFeeRate, setPayoutStatus } from "@/modules/training/payout.service";

const act = (fn: (fd: FormData) => Promise<unknown>) => async (_: ActionState, fd: FormData) => {
  const r = await runAction(async () => { await fn(fd); });
  revalidatePath("/panel", "layout");
  return r;
};

export const feeRateAction = act(async (fd) => setFeeRate(await getPrincipal(), { eventId: str(fd, "eventId"), staffRole: str(fd, "staffRole"), hourlyRate: num(fd, "hourlyRate"), userId: str(fd, "userId"), sessionId: str(fd, "sessionId") }));
export const approveDurationAction = act(async (fd) => approveDuration(await getPrincipal(), { sessionId: str(fd, "sessionId"), actualMinutes: num(fd, "actualMinutes") }));
export const payoutStatusAction = act(async (fd) => setPayoutStatus(await getPrincipal(), { payoutId: str(fd, "payoutId"), status: str(fd, "status"), note: str(fd, "note") }));
export const correctPayoutAction = act(async (fd) => correctPayout(await getPrincipal(), { payoutId: str(fd, "payoutId"), newMinutes: num(fd, "newMinutes"), reason: str(fd, "reason") }));
