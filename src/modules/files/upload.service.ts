import { randomToken } from "@/lib/crypto";
import { AppError } from "@/lib/errors";
import type { Principal } from "@/lib/authz";
import { rateLimit } from "@/lib/rate-limit";
import { FILE_KINDS } from "./file-policy";
import { uploadRepo } from "./upload.repo";
import { chunkIndexSchema, startUploadSchema } from "./upload.schema";
import { CHUNK_BYTES, UPLOAD_REF } from "./upload.shared";

const TTL_MS = 3600_000;
const MB = 1024 * 1024;
/** Tek dosya üst sınırı (`next.config.ts`); dosya türünün kendi sınırı ayrıca uygulanır. */
const maxBytes = () => Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? 100) * MB;
/** Henüz bir forma bağlanmamış geçici dosyaların toplam sınırı. */
const PENDING_LIMIT_BYTES = 200 * MB;

const missing = () => new AppError("NOT_FOUND", "Yükleme bulunamadı veya süresi doldu. Dosyayı yeniden seçin.");

/**
 * Parçalı yükleme başlatır. Girişsiz başvuran da transkript yükleyebildiği için oturum zorunlu değildir;
 * ziyaretçi transkript boyutuyla ve IP başına istek sayısıyla sınırlanır. Dosya içeriği, form gönderilince
 * `storeValidatedFile` içinde doğrulanır; o ana kadar hiçbir yerden okunamaz.
 */
export async function startUpload(p: Principal | null, input: unknown, meta: { ip?: string | null }) {
  const { name, size } = startUploadSchema.parse(input);
  await rateLimit(p ? `upload:${p.id}` : `upload:ip:${meta.ip ?? "?"}`, p ? 60 : 20, 3600);
  const limit = p ? maxBytes() : Math.min(maxBytes(), FILE_KINDS.transcript.maxBytes);
  if (size > limit) throw new AppError("VALIDATION", `Dosya en fazla ${limit / MB} MB olabilir.`);
  const now = new Date();
  await uploadRepo.purge(now);
  if ((await uploadRepo.pendingBytes(now)) + size > PENDING_LIMIT_BYTES) throw new AppError("RATE_LIMITED", "Şu anda çok fazla yükleme var. Birkaç dakika sonra tekrar deneyin.");
  return uploadRepo.create({ id: randomToken(), userId: p?.id ?? null, name, size, expiresAt: new Date(now.getTime() + TTL_MS) });
}

/** Yüklemeyi yalnızca başlatan kullanıcı sürdürebilir ve kullanabilir. */
async function ownUpload(p: Principal | null, id: string) {
  const u = await uploadRepo.find(id);
  if (!u || u.userId !== (p?.id ?? null) || u.expiresAt < new Date()) throw missing();
  return u;
}

export async function putChunk(p: Principal | null, id: string, rawIndex: unknown, data: Buffer) {
  const u = await ownUpload(p, id);
  const index = chunkIndexSchema.parse(rawIndex);
  const expected = Math.min(CHUNK_BYTES, u.size - index * CHUNK_BYTES);
  if (expected <= 0 || data.length !== expected) throw new AppError("VALIDATION", "Dosya parçası beklenen boyutta değil.");
  await uploadRepo.putChunk(id, index, data);
}

type FormFile = { name: string; data: Buffer };

/** Form alanındaki dosyaları okur: doğrudan gönderilen dosya ya da önceden parçalı yüklenmiş dosyanın kimliği. */
export async function formFiles(p: Principal | null, fd: FormData, key: string): Promise<FormFile[]> {
  const out: FormFile[] = [];
  for (const v of fd.getAll(key)) {
    if (v instanceof File) {
      if (v.size > 0) out.push({ name: v.name, data: Buffer.from(await v.arrayBuffer()) });
    } else if (v.startsWith(UPLOAD_REF)) {
      const u = await ownUpload(p, v.slice(UPLOAD_REF.length));
      const data = Buffer.concat(await uploadRepo.take(u.id));
      if (data.length !== u.size) throw new AppError("VALIDATION", "Dosya eksik yüklendi. Lütfen yeniden deneyin.");
      out.push({ name: u.name, data });
    }
  }
  return out;
}

export const formFile = async (p: Principal | null, fd: FormData, key: string): Promise<FormFile | null> => (await formFiles(p, fd, key))[0] ?? null;
