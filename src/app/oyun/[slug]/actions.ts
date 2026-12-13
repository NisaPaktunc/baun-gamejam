"use server";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal, requestMeta } from "@/lib/auth/current";
import { castVote } from "@/modules/jury/jury.service";

export async function voteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const gameId = z.string().cuid().parse(fd.get("gameId"));
    await castVote(await getPrincipal(), gameId, (await requestMeta()).ip ?? null);
  });
}
