import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { deliverAnnouncements } from "@/modules/announce/announce.service";
import { sendReminders } from "@/modules/announce/reminders.service";
import { expireInvitations } from "@/modules/application/application.service";
import { processOutbox } from "@/modules/notify/outbox-worker";
import { purgeExpiredData } from "./retention.service";

const JOBS = { invitations: expireInvitations, announcements: deliverAnnouncements, reminders: sendReminders, retention: purgeExpiredData, mail: processOutbox } as const;

/** Tüm zamanlanmış işler; hepsi yinelenebilir. Bir işin hatası diğerlerini durdurmaz. */
export async function runJobs() {
  const result: Record<string, unknown> = {};
  let failed = false;
  for (const [name, job] of Object.entries(JOBS)) {
    try {
      result[name] = await job();
    } catch (err) {
      failed = true;
      result[name] = "error";
      console.error(`[jobs] ${name}`, err instanceof Error ? err.name : "unknown");
    }
  }
  return { result, failed };
}

const EVERY_SEC = 600;
let nextCheck = 0;

/**
 * Site ziyaretiyle tetiklenir: barındırmanın günde bir çalışan cron'unu beklemeden, en çok 10 dakikada bir.
 * Sıra veritabanı sayacıyla alınır; birden çok sunucu kopyasında da aynı aralıkta tek kopya çalıştırır.
 */
export async function runDueJobs(now = Date.now()) {
  if (now < nextCheck) return false;
  nextCheck = now + 60_000; // bu kopya veritabanına en çok dakikada bir sorar
  try {
    await rateLimit("jobs:tick", 1, EVERY_SEC);
  } catch (err) {
    if (!(err instanceof AppError)) console.error("[jobs] tick", err instanceof Error ? err.name : "unknown");
    return false;
  }
  await runJobs();
  return true;
}
