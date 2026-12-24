import { createHash, randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, hasRole, requireAuth, type Principal } from "@/lib/authz";
import { FILE_KINDS, hasDangerousPdfContent, sanitizeFileName, sniffMime, type FileKind } from "./file-policy";
import { optimizeImage } from "./image";
import { storage } from "./storage";

const USER_QUOTA_BYTES = 200 * 1024 * 1024;

/** Dosyayı türüne göre doğrular ve depoya yazar; veritabanı kaydını çağıran oluşturur (bkz. fileRecordData). */
export async function storeValidatedFile(kind: FileKind, file: { name: string; data: Buffer }) {
  const policy = FILE_KINDS[kind];
  if (file.data.length === 0) throw new AppError("VALIDATION", "Dosya boş.");
  if (file.data.length > policy.maxBytes) throw new AppError("VALIDATION", `Dosya en fazla ${policy.maxBytes / 1024 / 1024} MB olabilir.`);
  let mime = sniffMime(file.data);
  if (!mime || !(policy.mimes as readonly string[]).includes(mime)) throw new AppError("VALIDATION", "Bu dosya türüne izin verilmiyor.");
  if (mime === "application/pdf" && hasDangerousPdfContent(file.data)) throw new AppError("VALIDATION", "Dosya güvenlik kontrolünden geçemedi.");
  let data = file.data;
  if (mime.startsWith("image/") && policy.visibility === "PUBLIC") {
    data = await optimizeImage(data);
    mime = "image/webp";
  }
  const ext = mime.split("/")[1].replace("jpeg", "jpg");
  const storageKey = `${policy.visibility.toLowerCase()}/${randomUUID()}.${ext}`;
  await storage.put(storageKey, data);
  return {
    storageKey,
    remove: () => storage.remove(storageKey),
    record: (ownerId: string) => ({
      ownerId, visibility: policy.visibility, storageKey, mime, size: data.length,
      originalName: sanitizeFileName(file.name), sha256: createHash("sha256").update(data).digest("hex"),
    }),
  };
}

export async function uploadFile(p: Principal | null, kind: FileKind, file: { name: string; data: Buffer }) {
  requireAuth(p);
  const used = await db.fileObject.aggregate({ where: { ownerId: p.id }, _sum: { size: true } });
  if ((used._sum.size ?? 0) + file.data.length > USER_QUOTA_BYTES) throw new AppError("VALIDATION", "Depolama kotanız doldu.");
  const stored = await storeValidatedFile(kind, file);
  try {
    return await db.fileObject.create({
      data: stored.record(p.id),
      select: { id: true, mime: true, size: true, originalName: true, visibility: true },
    });
  } catch (e) {
    await stored.remove();
    throw e;
  }
}

type StoredFile = { id: string; ownerId: string; visibility: "PUBLIC" | "PRIVATE" };

/** Galeri görseli/videosu paylaşımın görünürlüğünü izler: etkinliğe özel veya gizlenmiş içerik bağlantıyla da açılmaz. */
async function canReadMedia(p: Principal | null, f: StoredFile) {
  const posts = await db.mediaPost.findMany({ where: { fileId: f.id }, select: { eventId: true, visibility: true, status: true } });
  if (!posts.length) return "public" as const;
  if (posts.some((x) => x.visibility === "PUBLIC" && x.status === "VISIBLE")) return "revalidate" as const;
  const ok = !!p && (p.id === f.ownerId || posts.some((x) => can(p, "media.moderate", x.eventId) || (x.status === "VISIBLE" && p.roles.some((r) => r.eventId === x.eventId || r.role === "SYSTEM_ADMIN"))));
  return ok ? ("private" as const) : null;
}

/**
 * Özel dosyalar: sahibi; transkriptte o etkinliğin başvuru değerlendiricileri (kabul testi 06);
 * eğitim materyalinde etkinliğin katılımcı/eğitmenleri; oyun paketinde takım, jüri, organizatör ve
 * yayınlanmış oyunun jüri sürümünde herkes.
 */
async function canReadPrivate(p: Principal | null, f: StoredFile) {
  const versions = await db.gameVersion.findMany({ where: { buildFileId: f.id }, select: { id: true, game: { select: { eventId: true, teamId: true, isPublished: true, finalVersionId: true } } } });
  if (versions.some((v) => v.game.isPublished && v.game.finalVersionId === v.id)) return true;
  requireAuth(p);
  if (p.id === f.ownerId) return true;
  for (const { game: g } of versions)
    if (can(p, "event.manage", g.eventId) || can(p, "jury.evaluate", g.eventId) || (await db.teamMember.findFirst({ where: { teamId: g.teamId, userId: p.id } }))) return true;
  const apps = await db.application.findMany({ where: { transcriptFileId: f.id }, select: { eventId: true } });
  if (apps.some((a) => can(p, "application.review", a.eventId))) return true;
  const mats = await db.trainingMaterial.findMany({ where: { fileId: f.id }, select: { session: { select: { eventId: true, staff: { select: { userId: true } } } } } });
  return mats.some(({ session: s }) => can(p, "training.manage", s.eventId) || hasRole(p, "PARTICIPANT", s.eventId) || s.staff.some((x) => x.userId === p.id));
}

/** Dosya okuma: yetki yoksa varlığı da sızdırılmaz (NOT_FOUND). `cache` yanıtın önbellek politikasını belirler. */
export async function readFileFor(p: Principal | null, fileId: string) {
  const missing = () => new AppError("NOT_FOUND", "Dosya bulunamadı.");
  const f = await db.fileObject.findUnique({ where: { id: fileId } });
  if (!f) throw missing();
  const cache = f.visibility === "PUBLIC" ? await canReadMedia(p, f) : (await canReadPrivate(p, f)) ? ("private" as const) : null;
  if (!cache) throw missing();
  const data = await storage.get(f.storageKey).catch(() => { throw missing(); });
  return { meta: f, data, cache };
}
