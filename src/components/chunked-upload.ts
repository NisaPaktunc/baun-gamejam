import { CHUNK_BYTES, DIRECT_BYTES, UPLOAD_REF } from "@/modules/files/upload.shared";

const NETWORK = "Bağlantı koptuğu için dosya yüklenemedi. Lütfen yeniden deneyin.";

async function send(url: string, init: RequestInit) {
  const r = await fetch(url, init).catch(() => { throw new Error(NETWORK); });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? NETWORK);
  return r;
}

/**
 * Form tek isteğe sığmıyorsa dosyaları önce parçalar hâlinde yükler ve form alanına kimliklerini koyar.
 * Sığıyorsa form olduğu gibi döner. `onProgress` 0–100 arası yüzde bildirir.
 */
export async function uploadLargeFiles(fd: FormData, onProgress: (percent: number) => void): Promise<FormData> {
  const entries = [...fd.entries()];
  const total = entries.reduce((n, [, v]) => n + (v instanceof File ? v.size : 0), 0);
  if (total <= DIRECT_BYTES) return fd;
  const out = new FormData();
  let sent = 0;
  onProgress(0);
  for (const [key, v] of entries) {
    if (!(v instanceof File) || v.size === 0) { out.append(key, v); continue; }
    const start = await send("/api/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: v.name, size: v.size }) });
    const { id } = (await start.json()) as { id: string };
    for (let i = 0; i * CHUNK_BYTES < v.size; i++) {
      const part = v.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
      await send(`/api/uploads/${id}?i=${i}`, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: part });
      sent += part.size;
      onProgress(Math.round((sent / total) * 100));
    }
    out.append(key, UPLOAD_REF + id);
  }
  return out;
}
