import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loadPrincipal } from "@/lib/authz";
import { applicationFormContext } from "@/modules/application/application.service";
import { listPublishedGames } from "@/modules/jam/game.service";
import { myActiveTeamId } from "@/modules/team/team.service";
import { defaultEventSettings } from "@/modules/event/settings.schema";
import { cleanupUsers, makeUser, uid } from "./helpers";

let u: string, ev: string, slug: string;
beforeAll(async () => {
  u = (await makeUser()).id;
  slug = uid();
  const day = 86400000;
  ev = (await db.event.create({ data: { slug, name: "UI test", year: 2026, description: "-", status: "PUBLISHED", settings: defaultEventSettings,
    phases: { create: { type: "APPLICATION", startsAt: new Date(Date.now() - day), endsAt: new Date(Date.now() + day) } } } })).id;
});
afterAll(async () => { await db.event.deleteMany({ where: { id: ev } }); await cleanupUsers([u]); });

describe("katılımcı ekran servisleri", () => {
  it("başvuru formu bağlamı açık dönemi ve boş başvuruyu döner; ziyaretçi de görür", async () => {
    const g = await applicationFormContext(null, slug);
    expect(g).toMatchObject({ open: true, canEdit: true, mine: null, guest: true, allowedEmailDomains: defaultEventSettings.application.allowedEmailDomains });
    // Formdaki takım bileşimi yazısı sabit değil, etkinlik ayarından gelir.
    const ev = await db.event.findUniqueOrThrow({ where: { slug } });
    const settings = ev.settings as { teams: object };
    await db.event.update({ where: { slug }, data: { settings: { ...settings, teams: { count: 1, programmersPerTeam: 3, designersPerTeam: 2 } } } });
    expect((await applicationFormContext(null, slug)).teams).toMatchObject({ programmersPerTeam: 3, designersPerTeam: 2 });
    await db.event.update({ where: { slug }, data: { settings } });
    const c = await applicationFormContext(await loadPrincipal(u), slug);
    expect(c).toMatchObject({ open: true, canEdit: true, mine: null, guest: false });
  });

  it("taslak etkinlik formu bulunamaz", async () => {
    await db.event.update({ where: { id: ev }, data: { status: "DRAFT" } });
    await expect(applicationFormContext(await loadPrincipal(u), slug)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await db.event.update({ where: { id: ev }, data: { status: "PUBLISHED" } });
  });

  it("galeri yalnızca yayınlanmış oyunları listeler ve filtreyi doğrular", async () => {
    const games = await listPublishedGames({});
    expect(games.every((g) => g.slug)).toBe(true);
    await expect(listPublishedGames({ q: "x".repeat(200) })).rejects.toBeTruthy();
  });

  it("takımı olmayan kullanıcının aktif takımı yoktur", async () => {
    expect(await myActiveTeamId(await loadPrincipal(u))).toBeNull();
  });
});
