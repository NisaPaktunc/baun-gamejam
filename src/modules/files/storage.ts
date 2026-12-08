import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";

/** Depolama sürücüsü: geliştirmede yerel disk (public dışında), üretimde S3 uyumlu sürücü eklenebilir. */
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

export const storage: StorageDriver = localDriver;
