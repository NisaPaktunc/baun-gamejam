/** FormData okuma yardımcıları (doğrulama servis katmanında Zod ile yapılır). */
export const str = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" && v.trim() !== "" ? v.trim() : undefined; };
export const num = (fd: FormData, k: string) => { const v = str(fd, k); return v === undefined ? undefined : Number(v.replace(",", ".")); };
export const bool = (fd: FormData, k: string) => fd.get(k) === "on";
export const all = (fd: FormData, k: string) => fd.getAll(k).filter((x): x is string => typeof x === "string" && x !== "");
/** datetime-local değeri Türkiye saatidir (UTC+3); sunucuda doğru ana çevrilir. */
export const trDate = (v?: string) => (v ? new Date(`${v.length === 10 ? `${v}T00:00` : v}:00+03:00`) : undefined);
