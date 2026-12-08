import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";

const id = z.string().cuid();
const AUTO_HIDE_REPORTS = 3;

const inEvent = (p: Principal | null, eventId: string) => !!p?.roles.some((r) => r.eventId === eventId || r.role === "SYSTEM_ADMIN");

const postSchema = z.object({
  eventId: id,
  fileId: id,
  caption: z.string().trim().max(1000).optional(),
  visibility: z.enum(["PUBLIC", "EVENT"]).default("EVENT"),
  albumId: id.optional(),
  tagUserIds: z.array(id).max(20).default([]),
  tagTeamIds: z.array(id).max(10).default([]),
});

/** Katılımcı ve organizatörler paylaşım yapar; yalnızca kendi yüklediği görsel kullanılabilir. */
export async function createPost(p: Principal | null, input: unknown) {
  requireAuth(p);
  const d = postSchema.parse(input);
  if (!inEvent(p, d.eventId)) throw new AppError("FORBIDDEN", "Bu etkinlikte paylaşım yapamazsınız.");
  await rateLimit(`media:${p.id}`, 30, 3600);
  const f = await db.fileObject.findFirst({ where: { id: d.fileId, ownerId: p.id, visibility: "PUBLIC", mime: { startsWith: "image/" } } });
  if (!f) throw new AppError("VALIDATION", "Görsel geçersiz.");
  if (d.albumId && !(await db.album.findFirst({ where: { id: d.albumId, eventId: d.eventId } }))) throw new AppError("VALIDATION", "Albüm bu etkinliğe ait değil.");
  const validUsers = await db.roleAssignment.findMany({ where: { eventId: d.eventId, userId: { in: d.tagUserIds } }, select: { userId: true }, distinct: ["userId"] });
  const validTeams = await db.team.findMany({ where: { eventId: d.eventId, id: { in: d.tagTeamIds } }, select: { id: true } });
  return db.mediaPost.create({
    data: {
      eventId: d.eventId, fileId: d.fileId, caption: d.caption, visibility: d.visibility, albumId: d.albumId, authorId: p.id,
      tags: { create: [...validUsers.map((u) => ({ userId: u.userId })), ...validTeams.map((t) => ({ teamId: t.id }))] },
    },
  });
}

const listSchema = z.object({
  eventId: id.optional(),
  albumId: id.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  cursor: id.optional(),
  take: z.number().int().min(1).max(50).default(24),
});

/** Görünürlük: PUBLIC herkese; EVENT yalnızca etkinlik üyelerine; gizlenmiş içerik yalnızca moderatöre. */
export async function listPosts(p: Principal | null, input: unknown) {
  const d = listSchema.parse(input);
  const moderator = !!d.eventId && can(p, "media.moderate", d.eventId);
  const memberEvents = p ? p.roles.filter((r) => r.eventId).map((r) => r.eventId!) : [];
  const where: Prisma.MediaPostWhereInput = {
    eventId: d.eventId, albumId: d.albumId,
    createdAt: { gte: d.from, lte: d.to },
    ...(moderator ? {} : { status: "VISIBLE", OR: [{ visibility: "PUBLIC" }, { eventId: { in: memberEvents } }] }),
  };
  const items = await db.mediaPost.findMany({
    where, orderBy: { createdAt: "desc" }, take: d.take + 1, ...(d.cursor && { cursor: { id: d.cursor }, skip: 1 }),
    select: { id: true, eventId: true, fileId: true, caption: true, visibility: true, status: true, createdAt: true, authorId: true, _count: { select: { likes: true, comments: true } }, tags: { select: { userId: true, teamId: true } } },
  });
  return { items: items.slice(0, d.take), nextCursor: items.length > d.take ? items[d.take - 1].id : null };
}

async function visiblePost(p: Principal | null, postId: string) {
  const post = await db.mediaPost.findUnique({ where: { id: postId } });
  if (!post) throw new AppError("NOT_FOUND", "Paylaşım bulunamadı.");
  const ok = can(p, "media.moderate", post.eventId) || (post.status === "VISIBLE" && (post.visibility === "PUBLIC" || inEvent(p, post.eventId)));
  if (!ok) throw new AppError("NOT_FOUND", "Paylaşım bulunamadı.");
  return post;
}

export async function toggleLike(p: Principal | null, postId: string) {
  requireAuth(p);
  await visiblePost(p, postId);
  const del = await db.mediaLike.deleteMany({ where: { postId, userId: p.id } });
  if (del.count) return { liked: false };
  try {
    await db.mediaLike.create({ data: { postId, userId: p.id } });
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
  }
  return { liked: true };
}

export async function addComment(p: Principal | null, postId: string, body: string) {
  requireAuth(p);
  await visiblePost(p, postId);
  await rateLimit(`comment:${p.id}`, 60, 3600);
  return db.mediaComment.create({ data: { postId, authorId: p.id, body: z.string().trim().min(1).max(1000).parse(body) } });
}

/** Uygunsuz içerik bildirimi; eşik aşılınca içerik moderasyon bekleyene kadar otomatik gizlenir. */
export async function reportPost(p: Principal | null, postId: string, reason: string) {
  requireAuth(p);
  await visiblePost(p, postId);
  try {
    await db.mediaReport.create({ data: { postId, reporterId: p.id, reason: z.string().trim().min(3).max(500).parse(reason) } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new AppError("CONFLICT", "Bu içeriği zaten bildirdiniz.");
    throw e;
  }
  const open = await db.mediaReport.count({ where: { postId, resolvedAt: null } });
  if (open >= AUTO_HIDE_REPORTS) await db.mediaPost.update({ where: { id: postId }, data: { status: "HIDDEN" } });
}

export async function moderatePost(p: Principal | null, postId: string, status: "VISIBLE" | "HIDDEN", note: string) {
  const post = await db.mediaPost.findUnique({ where: { id: postId } });
  if (!post) throw new AppError("NOT_FOUND", "Paylaşım bulunamadı.");
  authorize(p, "media.moderate", post.eventId);
  await db.$transaction(async (tx) => {
    await tx.mediaPost.update({ where: { id: postId }, data: { status } });
    await tx.mediaReport.updateMany({ where: { postId, resolvedAt: null }, data: { resolvedAt: new Date() } });
    await audit({ actorId: p.id, eventId: post.eventId, action: `media.${status.toLowerCase()}`, entity: "MediaPost", entityId: postId, meta: { note } }, tx);
  });
}

export async function deletePost(p: Principal | null, postId: string) {
  requireAuth(p);
  const post = await db.mediaPost.findUnique({ where: { id: postId } });
  if (!post || (post.authorId !== p.id && !can(p, "media.moderate", post.eventId))) throw new AppError("NOT_FOUND", "Paylaşım bulunamadı.");
  await db.mediaPost.delete({ where: { id: postId } });
}

export async function createAlbum(p: Principal | null, eventId: string, title: string) {
  authorize(p, "media.moderate", eventId);
  return db.album.create({ data: { eventId, title: z.string().trim().min(2).max(100).parse(title) } });
}

/** Büyük ekran canlı paylaşım duvarı: yalnızca herkese açık ve görünür son paylaşımlar. */
export async function liveWall(eventId: string, since?: Date) {
  return db.mediaPost.findMany({
    where: { eventId, visibility: "PUBLIC", status: "VISIBLE", ...(since && { createdAt: { gt: since } }) },
    orderBy: { createdAt: "desc" }, take: 30, select: { id: true, fileId: true, caption: true, createdAt: true },
  });
}
