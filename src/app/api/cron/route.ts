import { safeEqual } from "@/lib/crypto";
import { processOutbox } from "@/modules/notify/outbox-worker";
import { expireInvitations } from "@/modules/application/application.service";
import { deliverAnnouncements, sendReminders } from "@/modules/announce/announce.service";
import { purgeExpiredData } from "@/modules/maintenance/retention.service";

const JOBS = { invitations: expireInvitations, announcements: deliverAnnouncements, reminders: sendReminders, retention: purgeExpiredData, mail: processOutbox } as const;

/** Zamanlanmış görevler (Vercel Cron vb.): Authorization: Bearer CRON_SECRET. Bir görevin hatası diğerlerini durdurmaz. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });
  const result: Record<string, unknown> = {};
  let failed = false;
  for (const [name, job] of Object.entries(JOBS)) {
    try {
      result[name] = await job();
    } catch (err) {
      failed = true;
      result[name] = "error";
      console.error(`[cron] ${name}`, err instanceof Error ? err.name : "unknown");
    }
  }
  return Response.json(result, { status: failed ? 500 : 200 });
}
