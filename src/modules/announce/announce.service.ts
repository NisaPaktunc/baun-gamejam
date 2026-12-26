import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { authorize, requireAuth, type Principal } from "@/lib/authz";
import { roleEnum } from "@/modules/users/users.schema";
import { enqueueEmail } from "@/modules/notify/outbox";
import { notifyUsers } from "@/modules/notify/notifications";

const schema = z.object({
  eventId: z.string().cuid().nullable(),
  title: z.string().trim().min(3).max(150),
  body: z.string().trim().min(1).max(10000),
  audience: z.array(roleEnum).min(1),
  sendEmail: z.boolean().default(false),
  publishAt: z.coerce.date().default(() => new Date()),
});

/** Etkinlik/rol bazlı duyuru; publishAt ile planlanabilir. Global duyuru yalnızca sistem yöneticisi. */
export async function createAnnouncement(p: Principal | null, input: unknown) {
  const d = schema.parse(input);
  if (d.eventId) authorize(p, "event.manage", d.eventId);
  else authorize(p, "system.manage");
  const a = await db.announcement.create({ data: { ...d, createdById: p.id } });
  await audit({ actorId: p.id, eventId: d.eventId, action: "announcement.create", entity: "Announcement", entityId: a.id });
  if (d.publishAt <= new Date()) await deliverAnnouncements();
  return a;
}

/** Zamanı gelen duyuruları hedef kitleye uygulama içi (ve isteğe bağlı e-posta) bildirim olarak dağıtır. Tekrar teslim yok. */
export async function deliverAnnouncements(now = new Date()) {
  const due = await db.announcement.findMany({ where: { publishAt: { lte: now }, deliveredAt: null } });
  for (const a of due) {
    await db.$transaction(async (tx) => {
      const r = await tx.announcement.updateMany({ where: { id: a.id, deliveredAt: null }, data: { deliveredAt: now } });
      if (r.count !== 1) return;
      const users = await tx.roleAssignment.findMany({
        where: { role: { in: a.audience }, ...(a.eventId ? { eventId: a.eventId } : {}), user: { isActive: true } },
        select: { userId: true, user: { select: { email: true, fullName: true } } },
        distinct: ["userId"],
      });
      await notifyUsers(tx, users.map((u) => u.userId), { type: "announcement", title: a.title, body: a.body.slice(0, 300), link: "/panel/bildirimler" });
      if (a.sendEmail) for (const u of users) await enqueueEmail(u.user.email, "announcement", { name: u.user.fullName, title: a.title, body: a.body }, tx, a.eventId);
    });
  }
  return due.length;
}

/** Kullanıcının rollerine ve etkinliklerine uyan yayınlanmış duyurular. */
export async function myAnnouncements(p: Principal | null) {
  requireAuth(p);
  const or = p.roles.map((r) => ({ audience: { has: r.role }, ...(r.eventId ? { OR: [{ eventId: r.eventId }, { eventId: null }] } : {}) }));
  if (!or.length) return [];
  return db.announcement.findMany({ where: { publishAt: { lte: new Date() }, OR: or }, orderBy: { publishAt: "desc" }, take: 50, select: { id: true, title: true, body: true, publishAt: true, eventId: true } });
}

/** Hatırlatmalar: süresi yaklaşan davet, teslim ve jüri değerlendirmesi. Aynı tür bildirim 24 saatte bir gider. */
export async function sendReminders(now = new Date()) {
  const soon = (h: number) => new Date(now.getTime() + h * 3600_000);
  const dayAgo = new Date(now.getTime() - 86400_000);
  const recentlyNotified = async (userId: string, type: string) => !!(await db.notification.findFirst({ where: { userId, type, createdAt: { gt: dayAgo } } }));
  let sent = 0;
  const send = async (userId: string, type: string, title: string, body: string, link: string) => {
    if (await recentlyNotified(userId, type)) return;
    await db.$transaction((tx) => notifyUsers(tx, [userId], { type, title, body, link }));
    sent++;
  };
  for (const inv of await db.invitation.findMany({ where: { status: "PENDING", deadline: { gt: now, lt: soon(24) } }, select: { application: { select: { userId: true } } } }))
    await send(inv.application.userId, "reminder.invitation", "Katılım onayı bekleniyor", "Katılımınızı onaylamak için son 24 saat.", "/panel/basvurularim");
  for (const jt of await db.jamTheme.findMany({ where: { OR: [{ submissionEnd: { gt: now, lt: soon(6) }, extendedUntil: null }, { extendedUntil: { gt: now, lt: soon(6) } }] }, select: { eventId: true } })) {
    const members = await db.teamMember.findMany({ where: { eventId: jt.eventId, team: { OR: [{ game: null }, { game: { versions: { none: {} } } }] } }, select: { userId: true } });
    for (const m of members) await send(m.userId, "reminder.submission", "Teslim süresi yaklaşıyor", "Takımınız henüz oyun teslim etmedi.", "/panel/takim?sekme=oyun");
  }
  const juryRoles = await db.roleAssignment.findMany({ where: { role: "JURY", event: { phases: { some: { type: "RESULTS", startsAt: { gt: now, lt: soon(48) } } } } }, select: { userId: true, eventId: true } });
  for (const j of juryRoles) {
    const missing = await db.game.count({ where: { eventId: j.eventId!, finalVersionId: { not: null }, evaluations: { none: { juryId: j.userId, status: "SUBMITTED" } } } });
    if (missing) await send(j.userId, "reminder.jury", "Değerlendirme bekleniyor", `${missing} oyun değerlendirmenizi bekliyor.`, "/panel/juri");
  }
  return sent;
}

export async function getAnnouncement(p: Principal | null, id: string) {
  const list = await myAnnouncements(p);
  const a = list.find((x) => x.id === id);
  if (!a) throw new AppError("NOT_FOUND", "Duyuru bulunamadı.");
  return a;
}

/** Organizatör listesi: etkinliğin tüm duyuruları (zamanlanmışlar dahil). */
export async function eventAnnouncements(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  return db.announcement.findMany({ where: { eventId }, orderBy: { publishAt: "desc" }, take: 100, select: { id: true, title: true, body: true, audience: true, sendEmail: true, publishAt: true, deliveredAt: true } });
}
