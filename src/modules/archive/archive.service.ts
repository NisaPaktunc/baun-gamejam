import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { videoFileIds } from "@/modules/media/media.service";

/**
 * Arşiv: yalnızca ARCHIVED etkinlikler; etkinliğin kendi (aktif) tema sürümüyle.
 * Kişisel veri yayımlanmaz: yalnızca ad-soyad ve rol; e-posta, öğrenci no, telefon, puan, transkript yok.
 */
export async function getArchive(slug: string) {
  const e = await db.event.findUnique({
    where: { slug },
    select: {
      id: true, slug: true, name: true, year: true, description: true, location: true, status: true,
      phases: { orderBy: { startsAt: "asc" }, select: { type: true, startsAt: true, endsAt: true } },
      themes: { where: { isActive: true }, select: { primaryColor: true, secondaryColor: true, fontFamily: true, layout: true, logoFileId: true, coverFileId: true } },
      sponsors: { select: { name: true, url: true, category: true, logoFileId: true } },
      trainings: { orderBy: { startsAt: "asc" }, select: { title: true, startsAt: true, plannedMinutes: true } },
      jamTheme: { select: { theme: true } },
      teams: { orderBy: { name: "asc" }, select: { name: true, members: { select: { user: { select: { fullName: true } } } } } },
      games: { where: { isPublished: true }, select: { title: true, slug: true, genre: true, coverFileId: true, team: { select: { name: true } } } },
      awardCategories: { orderBy: { order: "asc" }, select: { name: true, awards: { orderBy: { rank: "asc" }, select: { rank: true, game: { select: { title: true, slug: true } } } } } },
      roles: { where: { role: { in: ["ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY"] } }, select: { role: true, user: { select: { fullName: true } } } },
      mediaPosts: { where: { visibility: "PUBLIC", status: "VISIBLE" }, take: 60, orderBy: { createdAt: "desc" }, select: { fileId: true, caption: true } },
      _count: { select: { applications: true, teams: true, games: true, trainings: true } },
    },
  });
  if (!e || e.status !== "ARCHIVED") throw new AppError("NOT_FOUND", "Arşiv kaydı bulunamadı.");
  const videos = await videoFileIds(e.mediaPosts.map((m) => m.fileId));
  const people = (role: string) => e.roles.filter((r) => r.role === role).map((r) => r.user.fullName);
  const { roles: _r, _count, ...rest } = e; // eslint-disable-line @typescript-eslint/no-unused-vars
  return {
    ...rest,
    mediaPosts: e.mediaPosts.map((m) => ({ ...m, isVideo: videos.has(m.fileId) })),
    theme: e.themes[0] ?? null,
    teams: e.teams.map((t) => ({ name: t.name, members: t.members.map((m) => m.user.fullName) })),
    organizers: people("ORGANIZER"), instructors: people("INSTRUCTOR"), assistants: people("ASSISTANT_INSTRUCTOR"), jury: people("JURY"),
    stats: { applications: _count.applications, teams: _count.teams, games: _count.games, trainings: _count.trainings },
  };
}

const searchSchema = z.object({ year: z.coerce.number().int().optional(), q: z.string().trim().max(100).optional() });

export async function searchArchive(input: unknown) {
  const d = searchSchema.parse(input);
  return db.event.findMany({
    where: { status: "ARCHIVED", year: d.year, ...(d.q && { OR: [{ name: { contains: d.q, mode: "insensitive" } }, { description: { contains: d.q, mode: "insensitive" } }] }) },
    orderBy: { year: "desc" },
    select: { slug: true, name: true, year: true, themes: { where: { isActive: true }, select: { primaryColor: true, coverFileId: true } }, _count: { select: { games: true } } },
  });
}
