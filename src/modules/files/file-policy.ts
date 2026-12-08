/** Dosya türleri: uzantıya/istemci MIME'ına güvenilmez, içerik imzası (magic bytes) kontrol edilir. */
export const FILE_KINDS = {
  transcript: { mimes: ["application/pdf"], maxBytes: 10 * 1024 * 1024, visibility: "PRIVATE" },
  image: { mimes: ["image/png", "image/jpeg", "image/webp"], maxBytes: 5 * 1024 * 1024, visibility: "PUBLIC" },
  gamebuild: { mimes: ["application/zip"], maxBytes: 100 * 1024 * 1024, visibility: "PRIVATE" },
  media: { mimes: ["image/png", "image/jpeg", "image/webp"], maxBytes: 10 * 1024 * 1024, visibility: "PUBLIC" },
  material: { mimes: ["application/pdf", "image/png", "image/jpeg", "application/zip"], maxBytes: 50 * 1024 * 1024, visibility: "PRIVATE" },
} as const;

export type FileKind = keyof typeof FILE_KINDS;

const SIGNATURES: { mime: string; bytes: number[]; offset?: number }[] = [
  { mime: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/webp", bytes: [0x57, 0x45, 0x42, 0x50], offset: 8 },
  { mime: "application/zip", bytes: [0x50, 0x4b, 0x03, 0x04] },
];

export function sniffMime(buf: Buffer): string | null {
  for (const s of SIGNATURES) {
    const o = s.offset ?? 0;
    if (buf.length >= o + s.bytes.length && s.bytes.every((b, i) => buf[o + i] === b)) {
      if (s.mime === "image/webp" && buf.toString("ascii", 0, 4) !== "RIFF") continue;
      return s.mime;
    }
  }
  return null;
}

/** PDF içinde çalıştırılabilir içerik (JavaScript, otomatik eylem, gömülü dosya) reddedilir. */
export function hasDangerousPdfContent(buf: Buffer) {
  const s = buf.toString("latin1");
  return /\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA|RichMedia|XFA)\b/.test(s);
}

/** Kullanıcı dosya adı yalnızca gösterim için saklanır; depolama anahtarı rastgeledir. */
export function sanitizeFileName(name: string) {
  const base = name.normalize("NFC").replace(/[/\\]/g, "_").replace(/[^\p{L}\p{N}._ -]/gu, "").trim().slice(0, 120);
  return base || "dosya";
}
