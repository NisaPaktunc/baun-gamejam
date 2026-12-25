"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { all, str } from "@/lib/form";
import { uploadAll, uploadOne } from "@/modules/files/form-upload";
import { updateTeamProfile } from "@/modules/team/team.service";
import { createTask, openTicket, postDevlog, updateTask } from "@/modules/jam/jam.service";
import { finalizeVersion, saveGame, submitVersion } from "@/modules/jam/game.service";

const done = (r: ActionState) => (revalidatePath("/panel/takim"), r);
const s = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" && v.trim() !== "" ? v : undefined; };
const id = z.string().cuid();

export async function taskAction(_: ActionState, fd: FormData) {
  return done(await runAction(async () => { await createTask(await getPrincipal(), { teamId: s(fd, "teamId"), title: s(fd, "title"), assigneeId: s(fd, "assigneeId") }); }));
}
export async function moveTaskAction(fd: FormData) {
  await runAction(async () => { await updateTask(await getPrincipal(), { teamId: s(fd, "teamId"), taskId: s(fd, "taskId"), status: s(fd, "status") }); });
  revalidatePath("/panel/takim");
}
export async function devlogAction(_: ActionState, fd: FormData) {
  return done(await runAction(async () => { await postDevlog(await getPrincipal(), id.parse(s(fd, "teamId")), z.string().trim().min(3).max(5000).parse(s(fd, "body"))); }));
}
export async function ticketAction(_: ActionState, fd: FormData) {
  return done(await runAction(async () => { await openTicket(await getPrincipal(), id.parse(s(fd, "teamId")), z.string().trim().min(5).max(2000).parse(s(fd, "body"))); }));
}
export async function gameAction(_: ActionState, fd: FormData) {
  return done(await runAction(async () => {
    const p = await getPrincipal();
    const teamId = s(fd, "teamId");
    const coverFileId = (await uploadOne(p, fd, "cover", "image")) ?? s(fd, "existingCoverId");
    const screenshotFileIds = [...all(fd, "keepShot"), ...(await uploadAll(p, fd, "screenshots", "image"))];
    const credits = [...fd.keys()].filter((k) => k.startsWith("credit.")).flatMap((k) => { const role = str(fd, k); return role ? [{ userId: k.slice(7), role }] : []; });
    await saveGame(p, {
      teamId, title: s(fd, "title"), description: s(fd, "description"), genre: s(fd, "genre"), engine: s(fd, "engine"),
      technologies: s(fd, "technologies"), playInstructions: s(fd, "playInstructions"), coverFileId, screenshotFileIds, credits,
      videoUrl: s(fd, "videoUrl"), repoUrl: s(fd, "repoUrl"), downloadUrl: s(fd, "downloadUrl"),
    });
  }));
}
export async function versionAction(_: ActionState, fd: FormData) {
  return done(await runAction(async () => {
    const p = await getPrincipal();
    const buildFileId = await uploadOne(p, fd, "build", "gamebuild");
    await submitVersion(p, { gameId: s(fd, "gameId"), buildFileId, isHtml5: fd.get("isHtml5") === "on", notes: s(fd, "notes") });
  }));
}
export async function finalizeAction(_: ActionState, fd: FormData) {
  return done(await runAction(async () => { await finalizeVersion(await getPrincipal(), id.parse(s(fd, "gameId")), id.parse(s(fd, "versionId"))); }));
}
export async function teamProfileAction(_: ActionState, fd: FormData) {
  return done(await runAction(async () => {
    const p = await getPrincipal();
    await updateTeamProfile(p, { teamId: s(fd, "teamId"), name: s(fd, "name"), profile: str(fd, "profile") ?? null, repoUrl: str(fd, "repoUrl") ?? null, logoFileId: await uploadOne(p, fd, "logo", "image") });
  }));
}
