import { safeEqual } from "@/lib/crypto";
import { runJobs } from "@/modules/maintenance/jobs.service";

/** Zamanlanmış görevler (Vercel Cron vb.): Authorization: Bearer CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });
  const { result, failed } = await runJobs();
  return Response.json(result, { status: failed ? 500 : 200 });
}
