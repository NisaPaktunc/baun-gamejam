import type { Principal } from "@/lib/authz";
import type { FileKind } from "./file-policy";
import { uploadFile } from "./files.service";
import { formFiles } from "./upload.service";

/** Formdaki dosyaları doğrulayıp saklar ve kimliklerini döner; dosya seçilmemişse boş dizi. */
export async function uploadAll(p: Principal | null, fd: FormData, key: string, kind: FileKind) {
  const ids: string[] = [];
  for (const f of await formFiles(p, fd, key)) ids.push((await uploadFile(p, kind, f)).id);
  return ids;
}

export const uploadOne = async (p: Principal | null, fd: FormData, key: string, kind: FileKind): Promise<string | undefined> => (await uploadAll(p, fd, key, kind))[0];
