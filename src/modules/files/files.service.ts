import { createHash, randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, requireAuth, type Principal } from "@/lib/authz";
import { FILE_KINDS, hasDangerousPdfContent, sanitizeFileName, sniffMime, type FileKind } from "./file-policy";
import { storage } from "./storage";

const USER_QUOTA_BYTES = 200 * 1024 * 1024;

/** Dosyayı türüne göre doğrular ve depoya yazar; veritabanı kaydını çağıran oluşturur (bkz. fileRecordData). */
export async function storeValidatedFile(kind: FileKind, file: { name: string; data: Buffer }) {
  const policy = FILE_KINDS[kind];
  if (file.data.length === 0) throw new AppError("VALIDATION", "Dosya boş.");
  if (file.data.length > policy.maxBytes) throw new AppError("VALIDATION", `Dosya en fazla ${policy.maxBytes / 1024 / 1024} MB olabilir.`);
  const mime = sniffMime(file.data);
  if (!mime || !(policy.mimes as readonly string[]).includes(mime)) throw new AppError("VALIDATION", "Bu dosya türüne izin verilmiyor.");
  if (mime === "application/pdf" && hasDangerousPdfContent(file.data)) throw new AppError("VALIDATION", "Dosya güvenlik kontrolünden geçemedi.");
  const ext = mime.split("/")[1].replace("jpeg", "jpg");
  const storageKey = `${policy.visibility.toLowerCase()}/${randomUUID()}.${ext}`;
  await storage.put(storageKey, file.data);
  return {
    storageKey,
    remove: () => storage.remove(storageKey),
    record: (ownerId: string) => ({
      ownerId, visibility: policy.visibility, storageKey, mime, size: file.data.length,
      originalName: sanitizeFileName(file.name), sha256: createHash("sha256").update(file.data).digest("hex"),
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

/**
 * Dosya okuma yetkisi: herkese açık dosya veya sahibi; transkript için yalnızca
 * ilgili etkinlikte başvuru değerlendirme yetkisi olanlar (kabul testi 06).
 */
export async function readFileFor(p: Principal | null, fileId: string) {
  const f = await db.fileObject.findUnique({ where: { id: fileId } });
  if (!f) throw new AppError("NOT_FOUND", "Dosya bulunamadı.");
  if (f.visibility === "PRIVATE") {
    requireAuth(p);
    if (f.ownerId !== p.id) {
      const apps = await db.application.findMany({ where: { transcriptFileId: f.id }, select: { eventId: true } });
      if (!apps.some((a) => can(p, "application.review", a.eventId))) throw new AppError("NOT_FOUND", "Dosya bulunamadı.");
    }
  }
  return { meta: f, data: await storage.get(f.storageKey) };
}
