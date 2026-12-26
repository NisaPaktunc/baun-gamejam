import { describe, expect, it } from "vitest";
import type { Role } from "@/generated/prisma/client";
import { navItemsFor } from "@/lib/nav";

const nav = (roles: Role[], unread = 0) => navItemsFor({ id: "u", roles: roles.map((role) => ({ role, eventId: "e" })) }, unread);

describe("menü", () => {
  it.each<Role[][]>([[[]], [["APPLICANT"]], [["PARTICIPANT", "APPLICANT"]], [["ORGANIZER"]], [["INSTRUCTOR", "JURY", "ORGANIZER", "SYSTEM_ADMIN", "PARTICIPANT"]]])("%j: telefona sığan en fazla 4 ana öğe, tekrar yok", (roles) => {
    const { primary, more } = nav(roles);
    expect(primary.length).toBeLessThanOrEqual(4);
    const hrefs = [...primary, ...more].map((x) => x.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
  it("çok rollü kişide öne sığmayan sayfalar kaybolmaz", () => {
    const { primary, more } = nav(["INSTRUCTOR", "JURY", "ORGANIZER", "SYSTEM_ADMIN", "PARTICIPANT"]);
    const all = [...primary, ...more].map((x) => x.href);
    for (const h of ["/panel/yonetim", "/panel/egitim", "/panel/juri", "/panel/kamp", "/panel/takim", "/panel/kullanicilar", "/panel/basvurularim"]) expect(all).toContain(h);
  });
  it("okunmamış bildirim sayısı menüye taşınır", () => {
    expect(nav(["PARTICIPANT"], 3).primary.find((x) => x.href === "/panel/bildirimler")?.badge).toBe(3);
  });
});
