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
  const f = await db.fileObject.findFirst({ where: { id: d.fileId, ownerId: p.id, visibility: "PUBLIC", OR: [{ mime: { startsWith: "image/" } }, { mime: { startsWith: "video/" } }] } });
  if (!f) throw new AppError("VALIDATION", "Görsel veya video geçersiz.");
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

/** Verilen dosyalardan video olanlar (oynatıcı mı görsel mi çizileceğini belirler). */
export async function videoFileIds(fileIds: string[]) {
  return new Set((await db.fileObject.findMany({ where: { id: { in: fileIds }, mime: { startsWith: "video/" } }, select: { id: true } })).map((f) => f.id));
}

/** Büyük ekran canlı paylaşım duvarı: yalnızca herkese açık ve görünür son paylaşımlar. */
export async function liveWall(eventId: string, since?: Date) {
  const posts = await db.mediaPost.findMany({
    where: { eventId, visibility: "PUBLIC", status: "VISIBLE", ...(since && { createdAt: { gt: since } }) },
    orderBy: { createdAt: "desc" }, take: 30, select: { id: true, fileId: true, caption: true, createdAt: true },
  });
  const videos = await videoFileIds(posts.map((x) => x.fileId));
  return posts.map((x) => ({ ...x, isVideo: videos.has(x.fileId) }));
}

/**
 * Galeri akışı: listPosts görünürlük kurallarını uygular; buna yorumlar (yalnızca ad), beğeni durumu,
 * etiketler ve moderatör için açık şikâyet sayısı eklenir. E-posta vb. kişisel veri dönmez.
 */
export async function mediaFeed(p: Principal | null, input: unknown) {
  const { items, nextCursor } = await listPosts(p, input);
  const ids = items.map((i) => i.id);
  const [comments, mine, reports, events, albums] = await Promise.all([
    db.mediaComment.findMany({ where: { postId: { in: ids }, status: "VISIBLE" }, orderBy: { createdAt: "asc" }, select: { id: true, postId: true, body: true, authorId: true, createdAt: true } }),
    p ? db.mediaLike.findMany({ where: { postId: { in: ids }, userId: p.id }, select: { postId: true } }) : [],
    db.mediaReport.groupBy({ by: ["postId"], where: { postId: { in: ids }, resolvedAt: null }, _count: true }),
    db.event.findMany({ where: { id: { in: [...new Set(items.map((i) => i.eventId))] } }, select: { id: true, name: true } }),
    db.mediaPost.findMany({ where: { id: { in: ids } }, select: { id: true, album: { select: { title: true } } } }),
  ]);
  const userIds = [...new Set([...comments.map((c) => c.authorId), ...items.map((i) => i.authorId), ...items.flatMap((i) => i.tags.map((t) => t.userId)).filter((x): x is string => !!x)])];
  const teamIds = [...new Set(items.flatMap((i) => i.tags.map((t) => t.teamId)).filter((x): x is string => !!x))];
  const [users, teams] = await Promise.all([
    db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, fullName: true } }),
    db.team.findMany({ where: { id: { in: teamIds } }, select: { id: true, name: true } }),
  ]);
  const videos = await videoFileIds(items.map((i) => i.fileId));
  const first = (id: string) => users.find((u) => u.id === id)?.fullName.split(" ")[0] ?? "Katılımcı";
  return {
    nextCursor,
    items: items.map((i) => ({
      ...i,
      isVideo: videos.has(i.fileId),
      event: events.find((e) => e.id === i.eventId)?.name ?? "",
      album: albums.find((a) => a.id === i.id)?.album?.title ?? null,
      author: first(i.authorId),
      mine: i.authorId === p?.id,
      liked: mine.some((m) => m.postId === i.id),
      openReports: can(p, "media.moderate", i.eventId) ? reports.find((r) => r.postId === i.id)?._count ?? 0 : 0,
      tagNames: i.tags.map((t) => (t.userId ? first(t.userId) : teams.find((x) => x.id === t.teamId)?.name)).filter(Boolean) as string[],
      comments: comments.filter((c) => c.postId === i.id).map((c) => ({ id: c.id, body: c.body, author: first(c.authorId), createdAt: c.createdAt })),
    })),
  };
}

/** Paylaşım formu için: kullanıcının üyesi olduğu etkinlikler, albümler ve etiketlenebilecek takımlar. */
export async function mediaComposeContext(p: Principal | null) {
  if (!p) return [];
  const eventIds = [...new Set(p.roles.filter((r) => r.eventId).map((r) => r.eventId as string))];
  return db.event.findMany({
    where: { id: { in: eventIds }, status: "PUBLISHED" }, orderBy: { year: "desc" },
    select: { id: true, name: true, slug: true, albums: { select: { id: true, title: true } }, teams: { orderBy: { name: "asc" }, select: { id: true, name: true } } },
  });
}
