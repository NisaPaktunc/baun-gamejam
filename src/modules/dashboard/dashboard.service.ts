import { db } from "@/lib/db";
import { requireAuth, type Principal } from "@/lib/authz";
import { attendanceSummary } from "@/modules/training/attendance.service";
import { myAnnouncements } from "@/modules/announce/announce.service";
import { avatarsFor, getMyAvatarState } from "@/modules/avatar/avatar.service";

export type Mission = { title: string; detail: string; href: string };

function missionFor(phase: string | null, opts: { hasAvatar: boolean; hasTeam: boolean; submitted?: boolean; slug?: string }): Mission {
  if (!opts.hasAvatar) return { title: "Karakterini yarat", detail: "Platformdaki dijital temsilcini oluştur.", href: "/panel/karakter" };
  switch (phase) {
    case "APPLICATION": return { title: "Başvurunu tamamla", detail: "Son tarihten önce bilgilerini kontrol et.", href: `/etkinlik/${opts.slug}` };
    case "TRAINING": return { title: "Sonraki eğitime katıl", detail: "Devam oranın sertifika için önemli. Yaratıcı girdilerini de unutma.", href: "/panel/kamp" };
    case "JAM": return opts.submitted
      ? { title: "Jüriyi bekle", detail: "Oyunun teslim edildi. Devlog yazıp takımını kutla.", href: "/panel/takim" }
      : opts.hasTeam
      ? { title: "Oyununu teslim et", detail: "Takımınla son sürümü zamanında yükle.", href: "/panel/takim" }
      : { title: "Takımını bul", detail: "Takımlar açıklanınca ekibin burada görünecek.", href: "/panel/kamp" };
    case "RESULTS": return { title: "Sonuçları gör", detail: "Jüri ve halk oylaması açıklandı.", href: `/etkinlik/${opts.slug}` };
    case "BETWEEN": return { title: "Sıradaki aşamaya hazırlan", detail: "Takvimi kontrol et, oyunları keşfet.", href: `/etkinlik/${opts.slug}` };
    default: return { title: "Yeni maceraya katıl", detail: "Açık etkinliklere göz at ve başvur.", href: "/etkinlikler" };
  }
}

/** Katılımcı paneli: yalnızca oturumdaki kullanıcının ve rolü olduğu etkinliğin verisi döner (IDOR yok). */
export async function getParticipantDashboard(p: Principal | null) {
  requireAuth(p);
  const now = new Date();
  const eventIds = [...new Set(p.roles.filter((r) => r.eventId).map((r) => r.eventId as string))];
  const [state, event, announcements, certificates] = await Promise.all([
    getMyAvatarState(p),
    eventIds.length
      ? db.event.findFirst({ where: { id: { in: eventIds }, status: "PUBLISHED" }, orderBy: { year: "desc" }, include: { phases: true } })
      : null,
    myAnnouncements(p),
    db.certificate.findMany({ where: { userId: p.id, revokedAt: null }, orderBy: { issuedAt: "desc" }, take: 6, select: { id: true, type: true, issuedAt: true, event: { select: { name: true } } } }),
  ]);

  let ev = null;
  if (event) {
    const phase = event.phases.find((ph) => ph.startsAt <= now && now < ph.endsAt)?.type ?? null;
    const jam = event.phases.find((ph) => ph.type === "JAM") ?? null;
    const [sessions, attendance, membership] = await Promise.all([
      db.trainingSession.findMany({ where: { eventId: event.id, startsAt: { gte: now } }, orderBy: { startsAt: "asc" }, take: 3, select: { id: true, title: true, location: true, startsAt: true, plannedMinutes: true } }),
      attendanceSummary(p, event.id),
      db.teamMember.findUnique({
        where: { eventId_userId: { eventId: event.id, userId: p.id } },
        select: { team: { select: { id: true, name: true, game: { select: { title: true, finalVersionId: true } }, members: { select: { userId: true, category: true, user: { select: { fullName: true } } } } } } },
      }),
    ]);
    let team = null;
    if (membership) {
      const avatars = await avatarsFor(membership.team.members.map((m) => m.userId));
      team = {
        name: membership.team.name,
        game: membership.team.game,
        // Takım arkadaşının yalnızca adı ve avatarı gösterilir; e-posta/telefon yok.
        members: membership.team.members.map((m) => ({ id: m.userId, firstName: m.user.fullName.split(" ")[0], category: m.category, avatar: avatars[m.userId], me: m.userId === p.id })),
      };
    }
    const phases = [...event.phases].sort((a, b) => +a.startsAt - +b.startsAt).map((ph) => ({ type: ph.type, startsAt: ph.startsAt, endsAt: ph.endsAt, state: ph.endsAt <= now ? "done" : ph.startsAt <= now ? "now" : "next" }));
    ev = { id: event.id, slug: event.slug, name: event.name, phase, phases, jam: jam && { startsAt: jam.startsAt, endsAt: jam.endsAt }, sessions, attendance, team };
  }

  return {
    ...state,
    event: ev,
    mission: missionFor(ev ? (ev.phase ?? "BETWEEN") : null, { hasAvatar: !!state.avatar, hasTeam: !!ev?.team, submitted: !!ev?.team?.game?.finalVersionId, slug: ev?.slug }),
    announcements: announcements.slice(0, 4),
    certificates,
  };
}
