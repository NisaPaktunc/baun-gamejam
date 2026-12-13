import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";

/** Depolama sürücüsü: yerel disk (public dışında) veya veritabanı (STORAGE_DRIVER=db, sunucusuz barındırma için). */
export interface StorageDriver {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

const root = path.resolve(process.env.STORAGE_DIR ?? ".storage");

function resolveKey(key: string) {
  const p = path.resolve(root, key);
  if (!p.startsWith(root + path.sep)) throw new Error("invalid storage key"); // path traversal koruması
  return p;
}

export const localDriver: StorageDriver = {
  async put(key, data) {
    const p = resolveKey(key);
    await mkdir(path.dirname(p), { recursive: true });
    await writeFile(p, data, { flag: "wx" });
  },
  get: (key) => readFile(resolveKey(key)),
  remove: (key) => unlink(resolveKey(key)).catch(() => undefined),
};

/** Veritabanı sürücüsü: anahtar başına tek kayıt; üzerine yazma yok (yerel sürücüdeki "wx" ile aynı davranış). */
export const dbDriver: StorageDriver = {
  async put(key, data) {
    await db.storedBlob.create({ data: { key, data: new Uint8Array(data) } });
  },
  async get(key) {
    const b = await db.storedBlob.findUnique({ where: { key } });
    if (!b) throw new Error("storage key not found");
    return Buffer.from(b.data);
  },
  remove: (key) => db.storedBlob.deleteMany({ where: { key } }).then(() => undefined),
};

export const storage: StorageDriver = process.env.STORAGE_DRIVER === "db" ? dbDriver : localDriver;
