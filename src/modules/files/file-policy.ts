import { inflateSync } from "node:zlib";

/** Dosya türleri: uzantıya/istemci MIME'ına güvenilmez, içerik imzası (magic bytes) kontrol edilir. */
export const FILE_KINDS = {
  transcript: { mimes: ["application/pdf"], maxBytes: 10 * 1024 * 1024, visibility: "PRIVATE" },
  image: { mimes: ["image/png", "image/jpeg", "image/webp"], maxBytes: 5 * 1024 * 1024, visibility: "PUBLIC" },
  gamebuild: { mimes: ["application/zip"], maxBytes: 100 * 1024 * 1024, visibility: "PRIVATE" },
  media: { mimes: ["image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm"], maxBytes: 50 * 1024 * 1024, visibility: "PUBLIC" },
  material: { mimes: ["application/pdf", "image/png", "image/jpeg", "application/zip"], maxBytes: 50 * 1024 * 1024, visibility: "PRIVATE" },
} as const;

export type FileKind = keyof typeof FILE_KINDS;

const SIGNATURES: { mime: string; bytes: number[]; offset?: number }[] = [
  { mime: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/webp", bytes: [0x57, 0x45, 0x42, 0x50], offset: 8 },
  { mime: "application/zip", bytes: [0x50, 0x4b, 0x03, 0x04] },
  { mime: "video/mp4", bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 }, // ftyp
  { mime: "video/webm", bytes: [0x1a, 0x45, 0xdf, 0xa3] },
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

const PDF_ACTIVE = /\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)(?![A-Za-z0-9])/;
/** PDF adları "#4a" gibi kaçışlarla gizlenebilir; karşılaştırmadan önce çözülür. */
const pdfNames = (s: string) => s.replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

/**
 * PDF içinde çalıştırılabilir içerik (JavaScript, program başlatma, gömülü dosya) reddedilir.
 * Sıkıştırılmış sayfa/görsel akışları rastgele baytlardan oluştuğu için taranmaz (yanlış alarm verir);
 * nesne taşıyan akışlar (ObjStm) açılıp taranır. Yalnızca "ilk sayfayı aç" diyen OpenAction zararsızdır.
 */
export function hasDangerousPdfContent(buf: Buffer) {
  const s = buf.toString("latin1");
  let outside = "", pos = 0;
  while (pos < s.length) {
    const start = s.indexOf("stream", pos);
    if (start < 0) break;
    outside += s.slice(pos, start);
    const end = s.indexOf("endstream", start + 6);
    if (end < 0) { pos = start; break; }
    const dict = pdfNames(s.slice(Math.max(pos, s.lastIndexOf("obj", start)), start));
    if (/\/ObjStm(?![A-Za-z0-9])/.test(dict)) {
      const from = start + 6 + (s[start + 6] === "\r" ? 2 : 1);
      let body = buf.subarray(from, end);
      if (/FlateDecode|\/Fl(?![A-Za-z])/.test(dict)) {
        try { body = inflateSync(body, { maxOutputLength: 20 * 1024 * 1024 }); } catch { return true; } // açılamayan nesne akışı güvenilmez
      }
      outside += ` ${body.toString("latin1")} `;
    }
    pos = end + 9;
  }
  return PDF_ACTIVE.test(pdfNames(outside + s.slice(pos)));
}

/** Kullanıcı dosya adı yalnızca gösterim için saklanır; depolama anahtarı rastgeledir. */
export function sanitizeFileName(name: string) {
  const base = name.normalize("NFC").replace(/[/\\]/g, "_").replace(/[^\p{L}\p{N}._ -]/gu, "").trim().slice(0, 120);
  return base || "dosya";
}
