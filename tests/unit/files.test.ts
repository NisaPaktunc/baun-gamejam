import { describe, expect, it } from "vitest";
import { deflateSync } from "node:zlib";
import { strToU8, zipSync } from "fflate";
import sharp from "sharp";
import { hasDangerousPdfContent, sniffMime } from "@/modules/files/file-policy";
import { optimizeImage } from "@/modules/files/image";
import { assertPlayableBuild, safeEntryPath } from "@/modules/play/play";
import { render, TEMPLATE_FIELDS, DEFAULT_TEMPLATES } from "@/modules/notify/templates";

const pdf = (...parts: (string | Buffer)[]) => Buffer.concat(["%PDF-1.7\n", ...parts, "\n%%EOF"].map((x) => Buffer.from(x as string, "latin1")));
const zip = (files: Record<string, string>) => Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)]))));

describe("PDF güvenlik taraması", () => {
  it("sıradan belgelerdeki açılış sayfası ve rastgele sıkıştırılmış baytlar engellenmez", () => {
    expect(hasDangerousPdfContent(pdf("1 0 obj<</Type/Catalog/OpenAction[3 0 R /Fit]>>endobj"))).toBe(false);
    expect(hasDangerousPdfContent(pdf("4 0 obj<</Length 12>>stream\nxx/JS /AA yy\nendstream endobj"))).toBe(false);
  });
  it("gizlenmiş ad ve sıkıştırılmış nesne akışındaki JavaScript yakalanır", () => {
    expect(hasDangerousPdfContent(pdf("1 0 obj<</S/#4aavaScript/#4aS(x)>>endobj"))).toBe(true);
    const body = deflateSync(Buffer.from("5 0 <</S/JavaScript/JS(app.alert(1))>>"));
    expect(hasDangerousPdfContent(pdf("7 0 obj<</Type/ObjStm/Filter/FlateDecode>>stream\n", body, "\nendstream endobj"))).toBe(true);
    expect(hasDangerousPdfContent(pdf("7 0 obj<</Type/ObjStm/Filter/FlateDecode>>stream\nbozuk\nendstream endobj"))).toBe(true);
  });
});

describe("görsel ve video", () => {
  it("görsel küçültülür, WebP'ye çevrilir ve EXIF (konum) bilgisi atılır", async () => {
    const src = await sharp({ create: { width: 3000, height: 1000, channels: 3, background: "red" } }).withExif({ IFD0: { Artist: "gizli" }, IFD3: { GPSLatitudeRef: "N" } }).jpeg().toBuffer();
    expect((await sharp(src).metadata()).exif).toBeDefined();
    const m = await sharp(await optimizeImage(src)).metadata();
    expect(m).toMatchObject({ format: "webp", width: 1920, height: 640 });
    expect(m.exif).toBeUndefined();
    await expect(optimizeImage(Buffer.from("görsel değil"))).rejects.toThrow("Görsel okunamadı");
  });
  it("mp4 ve webm imzaları tanınır", () => {
    expect(sniffMime(Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]))).toBe("video/mp4");
    expect(sniffMime(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0]))).toBe("video/webm");
  });
});

describe("HTML5 paketi", () => {
  it("index.html kökte veya tek klasörde olmalı; bozuk zip reddedilir", () => {
    expect(() => assertPlayableBuild(zip({ "index.html": "x", "a.js": "1" }))).not.toThrow();
    expect(() => assertPlayableBuild(zip({ "oyun/index.html": "x", "oyun/a.js": "1" }))).not.toThrow();
    expect(() => assertPlayableBuild(zip({ "oyun.exe": "x" }))).toThrow(/index\.html/);
    expect(() => assertPlayableBuild(Buffer.from("PK bozuk"))).toThrow("Zip dosyası açılamadı.");
  });
  it("hatalı kodlanmış yol sunucu hatası değil, bulunamadı üretir", () => expect(safeEntryPath(["%E0%A4%A"])).toBeNull());
});

describe("e-posta şablonları", () => {
  it("varsayılan metinler yalnızca tanımlı alanları kullanır ve hepsi dolar", () => {
    for (const [key, fields] of Object.entries(TEMPLATE_FIELDS)) {
      const r = render(DEFAULT_TEMPLATES[key], Object.fromEntries(fields.map((f) => [f, `<${f}>`])));
      expect(r.text).not.toMatch(/\{\{|undefined/);
      expect(r.html).not.toContain("<name>");
    }
  });
});
