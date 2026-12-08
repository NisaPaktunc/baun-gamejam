import { z } from "zod";
import { BASES, OPTIONS, SKIN_TONES } from "./avatar.catalog";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Geçersiz renk.").transform((s) => s.toLowerCase());
const opt = <T extends readonly [string, ...string[]]>(v: T) => z.enum(v);

export const avatarSchema = z.object({
  name: z.string().trim().min(2, "En az 2 karakter.").max(24, "En fazla 24 karakter.").regex(/^[\p{L}\p{N} _.-]+$/u, "Yalnızca harf, rakam, boşluk ve _ . -"),
  base: z.enum(Object.keys(BASES) as [string, ...string[]]),
  skin: z.enum(SKIN_TONES),
  hair: opt(OPTIONS.hair), hairColor: hex,
  eyes: opt(OPTIONS.eyes), brows: opt(OPTIONS.brows),
  top: opt(OPTIONS.top), topColor: hex,
  bottom: opt(OPTIONS.bottom), bottomColor: hex,
  shoes: opt(OPTIONS.shoes),
  accessory: opt(OPTIONS.accessory), accessoryColor: hex,
});
export type AvatarInput = z.infer<typeof avatarSchema>;
