import type { Principal } from "@/lib/authz";
import type { FileKind } from "./file-policy";
import { uploadFile } from "./files.service";

const files = (fd: FormData, key: string) => fd.getAll(key).filter((f): f is File => f instanceof File && f.size > 0);

/** Formdaki dosyaları doğrulayıp saklar ve kimliklerini döner; dosya seçilmemişse boş dizi. */
export async function uploadAll(p: Principal | null, fd: FormData, key: string, kind: FileKind) {
  const ids: string[] = [];
  for (const f of files(fd, key)) ids.push((await uploadFile(p, kind, { name: f.name, data: Buffer.from(await f.arrayBuffer()) })).id);
  return ids;
}

export const uploadOne = async (p: Principal | null, fd: FormData, key: string, kind: FileKind): Promise<string | undefined> => (await uploadAll(p, fd, key, kind))[0];
