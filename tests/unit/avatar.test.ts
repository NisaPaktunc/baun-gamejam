import { describe, expect, it } from "vitest";
import { BASES, OPTIONS } from "@/modules/avatar/avatar.catalog";
import { renderAvatar, shade } from "@/modules/avatar/avatar.render";
import { avatarSchema } from "@/modules/avatar/avatar.schema";
import { levelFor } from "@/modules/avatar/avatar.service";

const T = [0, 50, 120, 200, 300];
const titles = { "1": "Beginner", "3": "Apprentice", "5": "Creator" };

describe("avatar", () => {
  it("seviye ve unvan eşiklerden hesaplanır", () => {
    expect(levelFor(0, T, titles)).toMatchObject({ level: 1, title: "Beginner", nextXp: 50 });
    expect(levelFor(130, T, titles)).toMatchObject({ level: 3, title: "Apprentice", levelXp: 120 });
    expect(levelFor(9999, T, titles)).toMatchObject({ level: 5, title: "Creator", nextXp: null });
  });

  it("her parça çizilir ve ızgara dışına taşmaz", () => {
    for (const cat of Object.keys(OPTIONS) as (keyof typeof OPTIONS)[])
      for (const o of OPTIONS[cat])
        for (const v of ["front", "back"] as const)
          for (const [x, y, w, h, f] of renderAvatar({ ...BASES.creator.preset, [cat]: o }, v)) {
            expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0);
            expect(x + w).toBeLessThanOrEqual(32); expect(y + h).toBeLessThanOrEqual(48);
            expect(f).toMatch(/^#[0-9a-f]{6}$/);
          }
  });

  it("renk yardımcısı sınırda kalır", () => {
    expect(shade("#ffffff", 0.5)).toBe("#ffffff");
    expect(shade("#808080", -1)).toBe("#000000");
  });

  it("şema bilinmeyen parça, serbest ten rengi ve zararlı isim kabul etmez", () => {
    const ok = { ...BASES.techie.preset, name: "Piksel Usta" };
    expect(avatarSchema.safeParse(ok).success).toBe(true);
    expect(avatarSchema.safeParse({ ...ok, hair: "x" }).success).toBe(false);
    expect(avatarSchema.safeParse({ ...ok, skin: "#123456" }).success).toBe(false);
    expect(avatarSchema.safeParse({ ...ok, topColor: "red;}" }).success).toBe(false);
    expect(avatarSchema.safeParse({ ...ok, name: "<script>" }).success).toBe(false);
  });
});
