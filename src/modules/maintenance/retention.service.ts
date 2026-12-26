import { db } from "@/lib/db";
import { storage } from "@/modules/files/storage";

const DAY = 86400_000;
/** docs/limitations.md › Veri saklama tablosuyla aynı tutulur. */
const TRANSCRIPT_DAYS_AFTER_RESULTS = 365;

/**
 * Zamanlanmış temizlik: süresi dolan oturum, token ve hız sınırı sayaçları, yarım kalan yüklemeler ile
 * sonuçlarının üzerinden bir yıl geçmiş arşiv etkinliklerinin transkript içerikleri silinir.
 * Dosya kaydı (içeriksiz) kalır; aynı dosyayı kullanan güncel bir başvuru varsa dokunulmaz.
 */
export async function purgeExpiredData(now = new Date()) {
  const [sessions, tokens] = await Promise.all([
    db.session.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: new Date(now.getTime() - 30 * DAY) } }] } }),
    db.oneTimeToken.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.rateLimitBucket.deleteMany({ where: { resetAt: { lt: now } } }),
    db.pendingUpload.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  const old = { status: "ARCHIVED" as const, phases: { some: { type: "RESULTS" as const, endsAt: { lt: new Date(now.getTime() - TRANSCRIPT_DAYS_AFTER_RESULTS * DAY) } } } };
  const candidates = await db.application.findMany({ where: { event: old }, select: { transcriptFileId: true }, distinct: ["transcriptFileId"] });
  const inUse = new Set((await db.application.findMany({ where: { transcriptFileId: { in: candidates.map((c) => c.transcriptFileId) }, NOT: { event: old } }, select: { transcriptFileId: true } })).map((a) => a.transcriptFileId));
  const files = await db.fileObject.findMany({ where: { id: { in: candidates.map((c) => c.transcriptFileId).filter((id) => !inUse.has(id)) } }, select: { storageKey: true } });
  for (const f of files) await storage.remove(f.storageKey);
  return { sessions: sessions.count, tokens: tokens.count, transcripts: files.length };
}
