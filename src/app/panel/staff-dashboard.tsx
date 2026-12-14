import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { managedEvents } from "@/modules/event/event.service";
import { mySessions } from "@/modules/training/training.service";
import { juryQueue } from "@/modules/jury/jury.service";
import { myAnnouncements } from "@/modules/announce/announce.service";
import { Badge, Empty, Panel, ROLE_TR, fmtDate } from "@/components/ui";
import { PixelIcon } from "@/components/pixel-icon";

/** Görevli paneli: organizatör, eğitmen, jüri ve yönetici için rol bazlı kısa yollar. Veriler yalnızca kişinin yetkili olduğu kapsamdan gelir. */
export async function StaffDashboard({ name }: { name: string }) {
  const p = await getPrincipal();
  const has = (...r: string[]) => !!p?.roles.some((x) => r.includes(x.role));
  const [events, sessions, jury, notes] = await Promise.all([
    has("SYSTEM_ADMIN", "ORGANIZER") ? managedEvents(p) : [],
    has("INSTRUCTOR", "ASSISTANT_INSTRUCTOR") ? mySessions(p) : [],
    has("JURY") ? juryQueue(p) : [],
    myAnnouncements(p),
  ]);
  const roles = [...new Set(p?.roles.map((r) => ROLE_TR[r.role]) ?? [])];
  const now = new Date();
  const upcoming = sessions.filter((s) => +s.startsAt + s.plannedMinutes * 60_000 >= +now).slice(0, 4);
  const juryTodo = jury.flatMap((e) => e.games.filter((g) => g.status !== "SUBMITTED").map((g) => ({ ...g, event: e.name })));

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 lg:px-8">
      <section className="relative overflow-hidden pixel-corners bg-gradient-to-br from-panel-2 via-panel to-bg-2 p-6 md:p-10">
        <div aria-hidden className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-violet/30 blur-3xl" />
        <p className="eyebrow relative">Görevli üssü · {roles.join(" · ")}</p>
        <h1 className="relative mt-2 font-display text-5xl font-bold uppercase leading-[0.9] tracking-tight md:text-6xl">Selam, <span className="text-lime">{name.split(" ")[0]}</span>.</h1>
        <p className="relative mt-3 max-w-2xl text-muted">Rolüne göre bugünkü işlerin aşağıda. Tüm işlemler sunucuda rol ve etkinlik yetkinle kontrol edilir.</p>
        <div className="relative mt-6 flex flex-wrap gap-2">
          {has("SYSTEM_ADMIN", "ORGANIZER") && <Link href="/panel/yonetim" className="btn-primary">Kontrol odası ▸</Link>}
          {has("INSTRUCTOR", "ASSISTANT_INSTRUCTOR") && <Link href="/panel/egitim" className="btn-primary">Eğitimlerim ▸</Link>}
          {has("JURY") && <Link href="/panel/juri" className="btn-primary">Jüri masası ▸</Link>}
          {has("SYSTEM_ADMIN") && <Link href="/panel/kullanicilar" className="btn-ghost">Kullanıcılar ▸</Link>}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {has("SYSTEM_ADMIN", "ORGANIZER") && (
          <Panel title="Yönettiğin etkinlikler" className="lg:col-span-7">
            {!events.length ? <Empty>Yönettiğin etkinlik yok.</Empty> : (
              <ul className="divide-y divide-line">
                {events.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="font-pixel text-2xl text-ink/30">{e.year}</span>
                    <span className="min-w-0 flex-1"><Link href={`/panel/yonetim/${e.slug}`} className="font-semibold hover:text-lime">{e.name}</Link>
                      <span className="block text-xs text-muted">{e._count.applications} başvuru · {e._count.teams} takım</span></span>
                    <Badge tone={e.status === "PUBLISHED" ? "lime" : e.status === "ARCHIVED" ? "muted" : "violet"}>{e.status === "PUBLISHED" ? "Yayında" : e.status === "ARCHIVED" ? "Arşiv" : "Taslak"}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        {has("INSTRUCTOR", "ASSISTANT_INSTRUCTOR") && (
          <Panel title="Sıradaki oturumların" className="lg:col-span-5">
            {!upcoming.length ? <Empty>Yaklaşan oturum yok. <Link href="/panel/egitim" className="text-lime">Tüm oturumlar ▸</Link></Empty> : (
              <ul className="space-y-2">
                {upcoming.map((s) => (
                  <li key={s.id} className="pixel-corners flex items-center gap-3 bg-bg-2 p-3">
                    <PixelIcon name="qr" size={18} className="text-lime" />
                    <span className="min-w-0 flex-1"><span className="font-semibold">{s.title}</span><span className="block text-xs text-muted">{fmtDate.format(s.startsAt)} · {s.location}</span></span>
                    <Link href={`/panel/egitim/${s.id}`} className="font-pixel text-xs text-lime">QR yoklama ▸</Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        {has("JURY") && (
          <Panel title={`Değerlendirme bekleyen oyunlar · ${juryTodo.length}`} className="lg:col-span-5">
            {!juryTodo.length ? <Empty>Tüm değerlendirmeler gönderildi.</Empty> : (
              <ul className="space-y-2">
                {juryTodo.slice(0, 6).map((g) => (
                  <li key={g.id} className="pixel-corners flex items-center gap-3 bg-bg-2 p-3">
                    <PixelIcon name="scale" size={18} className="text-lime" />
                    <span className="min-w-0 flex-1"><span className="font-semibold">{g.title}</span><span className="block text-xs text-muted">{g.event} · {g.team.name}</span></span>
                    <Badge tone={g.status === "DRAFT" ? "violet" : "muted"}>{g.status === "DRAFT" ? "Taslak" : "Bekliyor"}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        <section className="lg:col-span-7">
          <p className="eyebrow mb-3">Bildirimler</p>
          <ul className="space-y-2">
            {notes.length ? notes.slice(0, 4).map((a) => (
              <li key={a.id} className="pixel-corners flex gap-3 border-l-4 border-violet bg-panel p-4">
                <PixelIcon name="bell" size={18} className="mt-0.5 text-lavender" />
                <div className="min-w-0"><p className="font-semibold">{a.title}</p><p className="line-clamp-2 text-sm text-muted">{a.body}</p></div>
              </li>
            )) : <li className="surface p-4 text-muted">Yeni bildirim yok.</li>}
          </ul>
        </section>
      </div>
    </main>
  );
}
