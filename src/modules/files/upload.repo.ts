import { db } from "@/lib/db";

export const uploadRepo = {
  create: (data: { id: string; userId: string | null; name: string; size: number; expiresAt: Date }) => db.pendingUpload.create({ data, select: { id: true } }),
  find: (id: string) => db.pendingUpload.findUnique({ where: { id } }),
  /** Toplam bekleyen bayt; geçici dosyaların veritabanını doldurmasını engellemek için. */
  pendingBytes: async (now: Date) => (await db.pendingUpload.aggregate({ where: { expiresAt: { gt: now } }, _sum: { size: true } }))._sum.size ?? 0,
  putChunk: (uploadId: string, index: number, data: Buffer) =>
    db.uploadChunk.upsert({ where: { uploadId_index: { uploadId, index } }, create: { uploadId, index, data: new Uint8Array(data) }, update: { data: new Uint8Array(data) }, select: { index: true } }),
  /** Tek kullanımlık: parçalar okunur ve kayıt silinir. Eş zamanlı ikinci istek boş döner. */
  take: (id: string) =>
    db.$transaction(async (tx) => {
      const chunks = await tx.uploadChunk.findMany({ where: { uploadId: id }, orderBy: { index: "asc" }, select: { data: true } });
      const { count } = await tx.pendingUpload.deleteMany({ where: { id } });
      return count ? chunks.map((c) => Buffer.from(c.data)) : [];
    }, { timeout: 30_000 }),
  purge: (now: Date) => db.pendingUpload.deleteMany({ where: { expiresAt: { lt: now } } }),
};
