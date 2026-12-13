"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { uploadFile } from "@/modules/files/files.service";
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
    let coverFileId = s(fd, "existingCoverId");
    const cover = fd.get("cover");
    if (cover instanceof File && cover.size > 0) coverFileId = (await uploadFile(p, "image", { name: cover.name, data: Buffer.from(await cover.arrayBuffer()) })).id;
    await saveGame(p, {
      teamId: s(fd, "teamId"), title: s(fd, "title"), description: s(fd, "description"), genre: s(fd, "genre"), engine: s(fd, "engine"),
      technologies: s(fd, "technologies"), playInstructions: s(fd, "playInstructions"), coverFileId,
      videoUrl: s(fd, "videoUrl"), repoUrl: s(fd, "repoUrl"), downloadUrl: s(fd, "downloadUrl"),
    });
  }));
}
export async function versionAction(_: ActionState, fd: FormData) {
  return done(await runAction(async () => {
    const p = await getPrincipal();
    const build = fd.get("build");
    const buildFileId = build instanceof File && build.size > 0 ? (await uploadFile(p, "gamebuild", { name: build.name, data: Buffer.from(await build.arrayBuffer()) })).id : undefined;
    await submitVersion(p, { gameId: s(fd, "gameId"), buildFileId, isHtml5: fd.get("isHtml5") === "on", notes: s(fd, "notes") });
  }));
}
export async function finalizeAction(fd: FormData) {
  await runAction(async () => { await finalizeVersion(await getPrincipal(), id.parse(s(fd, "gameId")), id.parse(s(fd, "versionId"))); });
  revalidatePath("/panel/takim");
}
