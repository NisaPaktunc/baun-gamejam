import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { parseSettings } from "@/modules/event/event.service";
import { statusUrl } from "@/modules/application/track";
import { enqueueEmail } from "@/modules/notify/outbox";
import { notifyUsers } from "@/modules/notify/notifications";

const HOUR = 3600_000;
type Reminder = { userId: string; type: string; title: string; body: string; link: string; eventId: string; url?: string };

/**
 * Hatırlatmayı uygulama içi bildirim ve e-posta olarak yazar. Aynı kişiye aynı tür 24 saatte bir gider;
 * kilit sayesinde aynı anda çalışan iki zamanlanmış iş de çift hatırlatma üretmez.
 */
async function send(r: Reminder, now: Date) {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${r.userId}:${r.type}`}, 0))`;
    if (await tx.notification.findFirst({ where: { userId: r.userId, type: r.type, createdAt: { gt: new Date(now.getTime() - 24 * HOUR) } }, select: { id: true } })) return 0;
    const user = await tx.user.findUnique({ where: { id: r.userId }, select: { email: true, fullName: true, isActive: true } });
    if (!user?.isActive) return 0;
    await notifyUsers(tx, [r.userId], { type: r.type, title: r.title, body: r.body, link: r.link });
    await enqueueEmail(user.email, "reminder", { name: user.fullName, title: r.title, body: r.body, url: r.url ?? `${env.APP_URL}${r.link}` }, tx, r.eventId);
    return 1;
  });
}

/** Süresi yaklaşan başvuru, davet, eğitim, oyun teslimi ve jüri değerlendirmesi. Süreler etkinlik ayarındadır; 0 kapatır. */
export async function sendReminders(now = new Date()) {
  const events = await db.event.findMany({
    where: { status: "PUBLISHED" },
    select: { id: true, name: true, slug: true, settings: true, phases: { select: { type: true, startsAt: true, endsAt: true } }, jamTheme: { select: { submissionEnd: true, extendedUntil: true } } },
  });
  let sent = 0;
  for (const e of events) {
    const { reminders: h, application } = parseSettings(e.settings);
    const until = (hours: number) => new Date(now.getTime() + hours * HOUR);
    const due = (at: Date | null | undefined, hours: number) => !!at && at > now && at <= until(hours);
    const list: Omit<Reminder, "eventId">[] = [];

    const apply = e.phases.find((x) => x.type === "APPLICATION");
    if (apply && apply.startsAt <= now && due(apply.endsAt, h.applicationHours)) {
      const type = `reminder.application:${e.id}`;
      const waiting = await db.user.findMany({
        where: {
          isActive: true, emailVerifiedAt: { not: null }, roles: { some: { role: "APPLICANT" } }, applications: { none: { eventId: e.id } },
          OR: application.allowedEmailDomains.map((d) => ({ email: { endsWith: `@${d}` } })),
        },
        select: { id: true },
      });
      for (const u of waiting) list.push({ userId: u.id, type, title: "Başvurular kapanıyor", body: `${e.name} başvurusu için son saatler. Henüz başvurmadın.`, link: `/etkinlik/${e.slug}/basvuru` });
      if (application.allowUpdateUntilDeadline) {
        const applied = await db.application.findMany({ where: { eventId: e.id, status: "SUBMITTED" }, select: { id: true, userId: true, user: { select: { passwordHash: true } } } });
        for (const a of applied) list.push({ userId: a.userId, type, title: "Başvurunu düzenlemek için son saatler", body: `${e.name} başvurunda değişiklik yapacaksan süre dolmadan tamamla.`, link: "/panel/basvurularim", url: statusUrl(a.id, !!a.user.passwordHash) });
      }
    }

    for (const inv of await db.invitation.findMany({ where: { status: "PENDING", deadline: { gt: now, lte: until(h.invitationHours) }, application: { eventId: e.id } }, select: { application: { select: { userId: true } } } }))
      list.push({ userId: inv.application.userId, type: "reminder.invitation", title: "Katılım onayı bekleniyor", body: `${e.name} için yerini korumak istiyorsan katılımını süre dolmadan onayla.`, link: "/panel/basvurularim" });

    const sessions = await db.trainingSession.findMany({ where: { eventId: e.id, startsAt: { gt: now, lte: until(h.trainingHours) } }, select: { id: true, title: true, location: true, startsAt: true, staff: { select: { userId: true } } } });
    if (sessions.length) {
      const participants = await db.roleAssignment.findMany({ where: { eventId: e.id, role: "PARTICIPANT" }, select: { userId: true } });
      for (const s of sessions) {
        const when = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(s.startsAt);
        const staff = new Set(s.staff.map((x) => x.userId));
        const body = `${s.title}: ${when}${s.location ? `, ${s.location}` : ""}.`;
        for (const userId of new Set([...staff, ...participants.map((x) => x.userId)]))
          list.push({ userId, type: `reminder.training:${s.id}`, title: "Eğitim yaklaşıyor", body, link: staff.has(userId) ? `/panel/egitim/${s.id}` : "/panel/kamp" });
      }
    }

    if (due(e.jamTheme?.extendedUntil ?? e.jamTheme?.submissionEnd, h.submissionHours)) {
      const members = await db.teamMember.findMany({ where: { eventId: e.id, team: { OR: [{ game: null }, { game: { versions: { none: {} } } }] } }, select: { userId: true } });
      for (const m of members) list.push({ userId: m.userId, type: "reminder.submission", title: "Teslim süresi yaklaşıyor", body: "Takımın henüz oyun teslim etmedi.", link: "/panel/takim?sekme=oyun" });
    }

    if (due(e.phases.find((x) => x.type === "RESULTS")?.startsAt, h.juryHours))
      for (const j of await db.roleAssignment.findMany({ where: { eventId: e.id, role: "JURY" }, select: { userId: true } })) {
        const missing = await db.game.count({ where: { eventId: e.id, finalVersionId: { not: null }, evaluations: { none: { juryId: j.userId, status: "SUBMITTED" } } } });
        if (missing) list.push({ userId: j.userId, type: "reminder.jury", title: "Değerlendirme bekleniyor", body: `${missing} oyun değerlendirmeni bekliyor.`, link: "/panel/juri" });
      }

    for (const r of list) sent += await send({ ...r, eventId: e.id }, now);
  }
  return sent;
}
