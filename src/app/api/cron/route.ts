import { safeEqual } from "@/lib/crypto";
import { processOutbox } from "@/modules/notify/outbox-worker";
import { expireInvitations } from "@/modules/application/application.service";

/** Zamanlanmış görevler (Vercel Cron vb.): Authorization: Bearer CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });
  const expired = await expireInvitations();
  const mail = await processOutbox();
  return Response.json({ expired, ...mail });
}
