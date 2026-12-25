"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { all, str } from "@/lib/form";
import { uploadFile } from "@/modules/files/files.service";
import { addComment, createAlbum, createPost, deletePost, moderatePost, reportPost, toggleLike } from "@/modules/media/media.service";

const id = z.string().cuid();
const act = (fn: (fd: FormData) => Promise<unknown>) => async (_: ActionState, fd: FormData) => {
  const r = await runAction(async () => { await fn(fd); });
  revalidatePath("/galeri", "layout"); revalidatePath("/panel/yonetim", "layout");
  return r;
};

/** Görsel önce içerik imzası ve boyut kontrolünden geçer (files.service), sonra paylaşım oluşturulur. */
export const postAction = act(async (fd) => {
  const p = await getPrincipal();
  const f = fd.get("image");
  if (!(f instanceof File) || f.size === 0) throw new AppError("VALIDATION", "Bir fotoğraf veya video seçin.");
  const file = await uploadFile(p, "media", { name: f.name, data: Buffer.from(await f.arrayBuffer()) });
  await createPost(p, { eventId: str(fd, "eventId"), fileId: file.id, caption: str(fd, "caption"), visibility: str(fd, "visibility"), albumId: str(fd, "albumId"), tagTeamIds: all(fd, "tagTeamIds") });
});
export const likeAction = act(async (fd) => toggleLike(await getPrincipal(), id.parse(str(fd, "postId"))));
export const commentAction = act(async (fd) => addComment(await getPrincipal(), id.parse(str(fd, "postId")), str(fd, "body") ?? ""));
export const reportAction = act(async (fd) => reportPost(await getPrincipal(), id.parse(str(fd, "postId")), str(fd, "reason") ?? ""));
export const deletePostAction = act(async (fd) => deletePost(await getPrincipal(), id.parse(str(fd, "postId"))));
export const moderateAction = act(async (fd) => moderatePost(await getPrincipal(), id.parse(str(fd, "postId")), z.enum(["VISIBLE", "HIDDEN"]).parse(str(fd, "status")), str(fd, "note") ?? ""));
export const albumAction = act(async (fd) => createAlbum(await getPrincipal(), id.parse(str(fd, "eventId")), str(fd, "title") ?? ""));
