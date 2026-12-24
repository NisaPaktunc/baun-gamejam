import { readFile } from "node:fs/promises";
import path from "node:path";
import type { PDFFont } from "pdf-lib";

/** Türkçe karakterli gömülü yazı tipi (DejaVu). */
let fonts: Promise<[Buffer, Buffer]> | undefined;
export const loadFonts = () =>
  (fonts ??= Promise.all([readFile(path.join(process.cwd(), "assets/fonts/DejaVuSans.ttf")), readFile(path.join(process.cwd(), "assets/fonts/DejaVuSans-Bold.ttf"))]));

/** Metni verilen genişliğe sığacak satırlara böler. */
export function wrapText(text: string, font: PDFFont, size: number, maxWidth: number) {
  return text.split("\n").flatMap((para) => {
    const lines: string[] = [];
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(next, size) > maxWidth) { lines.push(line); line = word; } else line = next;
    }
    return [...lines, line];
  });
}

/** Tek satırlık metni genişliğe sığdırmak için yazı boyutunu küçültür. */
export function fitSize(text: string, font: PDFFont, size: number, maxWidth: number) {
  const w = font.widthOfTextAtSize(text, size);
  return w > maxWidth ? (size * maxWidth) / w : size;
}
