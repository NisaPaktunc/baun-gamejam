import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadPrincipal } from "@/lib/authz";
import { getParticipantDashboard } from "@/modules/dashboard/dashboard.service";
import { cleanupUsers, makeUser } from "./helpers";

let u: string;
beforeAll(async () => { u = (await makeUser()).id; });
afterAll(() => cleanupUsers([u]));

describe("katılımcı paneli", () => {
  it("giriş yapmamış kullanıcıya veri dönmez", async () => {
    await expect(getParticipantDashboard(null)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("etkinliği ve avatarı olmayan kullanıcıya sıradaki iş başvurmaktır; karakter isteğe bağlı kalır", async () => {
    const d = await getParticipantDashboard(await loadPrincipal(u));
    expect(d.event).toBeNull();
    expect(d.avatar).toBeNull();
    expect(d.mission.href).toBe("/etkinlikler");
    expect(d.progress.level).toBe(1);
  });
});
