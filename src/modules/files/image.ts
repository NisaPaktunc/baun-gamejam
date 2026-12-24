import sharp from "sharp";
import { AppError } from "@/lib/errors";

const MAX_EDGE = 1920;

/**
 * Yüklenen görseli yeniden kodlar: en fazla 1920 px, WebP. Yeniden kodlama konum (GPS) dahil tüm EXIF
 * bilgisini ve dosyaya eklenmiş yabancı içeriği atar; yön bilgisi uygulanır.
 */
export async function optimizeImage(data: Buffer) {
  try {
    return await sharp(data, { limitInputPixels: 50_000_000 }).rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw new AppError("VALIDATION", "Görsel okunamadı veya çok büyük.");
  }
}
