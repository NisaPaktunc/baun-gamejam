import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadPrincipal } from "@/lib/authz";
import { BASES } from "@/modules/avatar/avatar.catalog";
import { avatarsFor, computeProgress, saveMyAvatar } from "@/modules/avatar/avatar.service";
import { cleanupUsers, makeUser } from "./helpers";

let a: string, b: string;
const input = { ...BASES.explorer.preset, name: "Kaşif" };

beforeAll(async () => { [a, b] = (await Promise.all([makeUser(), makeUser()])).map((u) => u.id); });
afterAll(() => cleanupUsers([a, b]));

describe("avatar servisi", () => {
  it("giriş yapmamış kullanıcı kaydedemez", async () => {
    await expect(saveMyAvatar(null, input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("yeni kullanıcı seviye 1, XP 0", async () => {
    expect(await computeProgress(a)).toMatchObject({ xp: 0, level: 1, title: "Beginner" });
  });

  it("kullanıcı kendi avatarını kaydeder; istemciden gelen userId yok sayılır", async () => {
    const saved = await saveMyAvatar(await loadPrincipal(a), { ...input, userId: b, hair: "short" });
    expect(saved.userId).toBe(a);
    const map = await avatarsFor([a, b]);
    expect(map[a]).toMatchObject({ hair: "short", name: "Kaşif" });
    expect(map[b].base).toBeTruthy(); // avatarı olmayan için sabit başlangıç karakteri
  });

  it("tüm başlangıç karakterleri seviye 1'de kullanılabilir", async () => {
    for (const base of Object.values(BASES)) await expect(saveMyAvatar(await loadPrincipal(b), { ...base.preset, name: "Test" })).resolves.toBeTruthy();
  });

  it("seviyesi yetmeyen kilitli parça sunucuda reddedilir", async () => {
    await expect(saveMyAvatar(await loadPrincipal(a), { ...input, accessory: "crown" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
