import { db } from "@/lib/db";
import { requireAuth, type Principal } from "@/lib/authz";
import { attendanceSummary } from "@/modules/training/attendance.service";
import { myAnnouncements } from "@/modules/announce/announce.service";
import { myNotifications } from "@/modules/notify/notifications";
import { avatarsFor, getMyAvatarState } from "@/modules/avatar/avatar.service";

export type Mission = { title: string; detail: string; href: string; cta: string };
type LatestApplication = { status: string; event: { name: string; slug: string }; invitation: { status: string; deadline: Date } | null } | null;

/** Etkinliğe henüz katılmamış kişinin tek sıradaki işi: varsa başvurusunun durumu, yoksa başvurmak. */
function applicantMission(app: LatestApplication, now: Date): Mission {
  const href = "/panel/basvurularim";
  if (!app) return { title: "Bir etkinliğe başvur", detail: "Açık etkinliklere göz at ve başvurunu gönder.", href: "/etkinlikler", cta: "Etkinliklere bak" };
  if (app.status === "ACCEPTED" && app.invitation?.status === "PENDING" && app.invitation.deadline > now)
    return { title: "Katılımını onayla", detail: `${app.event.name} için kabul edildin. Yerini korumak için onayla.`, href, cta: "Onayla" };
  switch (app.status) {
    case "SUBMITTED": return { title: "Başvurun alındı", detail: `${app.event.name} sonucu e-postana ve buraya gelecek.`, href, cta: "Başvurumu gör" };
    case "UNDER_REVIEW": return { title: "Başvurun değerlendiriliyor", detail: `${app.event.name} sonucu e-postana ve buraya gelecek.`, href, cta: "Başvurumu gör" };
    case "WAITLISTED": return { title: "Yedek listedesin", detail: `${app.event.name} için yer açılırsa sırayla davet edeceğiz.`, href, cta: "Başvurumu gör" };
    default: return { title: "Yeni bir etkinliğe başvur", detail: "Açık etkinliklere göz at.", href: "/etkinlikler", cta: "Etkinliklere bak" };
  }
}

function missionFor(phase: string, opts: { hasTeam: boolean; submitted?: boolean; slug: string }): Mission {
  const page = `/etkinlik/${opts.slug}`;
  switch (phase) {
    case "APPLICATION": return { title: "Eğitimlerin başlamasını bekle", detail: "Programı ve tarihleri etkinlik sayfasında görebilirsin.", href: page, cta: "Etkinliği gör" };
    case "TRAINING": return { title: "Sıradaki eğitime katıl", detail: "Sertifika için devam oranın önemli. Yaratıcı girdilerini de doldurmayı unutma.", href: "/panel/kamp", cta: "Eğitimleri gör" };
    case "JAM": return opts.submitted
      ? { title: "Oyunun teslim edildi", detail: "Jüri değerlendirecek. Süre bitmeden yeni sürüm yükleyebilirsin.", href: "/panel/takim?sekme=oyun", cta: "Oyunu gör" }
      : opts.hasTeam
      ? { title: "Oyununu teslim et", detail: "Son sürümü süre bitmeden yükle ve jüriye sun.", href: "/panel/takim?sekme=oyun", cta: "Teslime git" }
      : { title: "Takımını bekle", detail: "Takımlar açıklanınca ekibin burada görünecek.", href: "/panel/takim", cta: "Takım sayfası" };
    case "RESULTS": return { title: "Sonuçları gör", detail: "Kazananlar etkinlik sayfasında.", href: page, cta: "Sonuçlara git" };
    default: return { title: "Sıradaki aşamayı bekle", detail: "Tarihler aşağıdaki takvimde.", href: page, cta: "Etkinliği gör" };
  }
}

/** Katılımcı paneli: yalnızca oturumdaki kullanıcının ve rolü olduğu etkinliğin verisi döner (IDOR yok). */
export async function getParticipantDashboard(p: Principal | null) {
  requireAuth(p);
  const now = new Date();
  const eventIds = [...new Set(p.roles.filter((r) => r.eventId).map((r) => r.eventId as string))];
  const [state, event, announcements, certificates, notifications, application] = await Promise.all([
    getMyAvatarState(p),
    eventIds.length
      ? db.event.findFirst({ where: { id: { in: eventIds }, status: "PUBLISHED" }, orderBy: { year: "desc" }, include: { phases: true } })
      : null,
    myAnnouncements(p),
    db.certificate.findMany({ where: { userId: p.id, revokedAt: null }, orderBy: { issuedAt: "desc" }, take: 6, select: { id: true, type: true, issuedAt: true, event: { select: { name: true } } } }),
    myNotifications(p, true),
    db.application.findFirst({ where: { userId: p.id, event: { status: "PUBLISHED" } }, orderBy: { submittedAt: "desc" }, select: { status: true, event: { select: { name: true, slug: true } }, invitation: { select: { status: true, deadline: true } } } }),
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
    mission: ev ? missionFor(ev.phase ?? "BETWEEN", { hasTeam: !!ev.team, submitted: !!ev.team?.game?.finalVersionId, slug: ev.slug }) : applicantMission(application, now),
    notifications: notifications.slice(0, 3),
    announcements: announcements.slice(0, 4),
    certificates,
  };
}
