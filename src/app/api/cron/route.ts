import { safeEqual } from "@/lib/crypto";
import { processOutbox } from "@/modules/notify/outbox-worker";
import { expireInvitations } from "@/modules/application/application.service";
import { deliverAnnouncements, sendReminders } from "@/modules/announce/announce.service";

/** Zamanlanmış görevler (Vercel Cron vb.): Authorization: Bearer CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });
  const expired = await expireInvitations();
  const announcements = await deliverAnnouncements();
  const reminders = await sendReminders();
  const mail = await processOutbox();
  return Response.json({ expired, announcements, reminders, ...mail });
}
