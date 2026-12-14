import Link from "next/link";
import { Suspense } from "react";
import { listPublicEvents } from "@/modules/event/event.service";
import { Badge, Empty, PageShell, SiteHeader, inputCls } from "@/components/ui";

export const metadata = { title: "Etkinlikler" };

async function List({ searchParams }: { searchParams: Promise<{ yil?: string; arsiv?: string; q?: string }> }) {
  const sp = await searchParams;
  const all = await listPublicEvents();
  const years = [...new Set(all.map((e) => e.year))];
  const q = sp.q?.trim().toLocaleLowerCase("tr");
  const events = all.filter((e) => (!sp.yil || e.year === Number(sp.yil)) && (!sp.arsiv || e.status === "ARCHIVED") && (!q || e.name.toLocaleLowerCase("tr").includes(q)));
  const filter = (
    <form action="/etkinlikler" className="mb-6 flex flex-wrap items-center gap-2">
      <input name="q" defaultValue={sp.q} placeholder="Ara…" className={`${inputCls} w-48!`} aria-label="Etkinlik ara" />
      <select name="yil" defaultValue={sp.yil ?? ""} className={`${inputCls} w-auto!`} aria-label="Yıl"><option value="">Tüm yıllar</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="arsiv" value="1" defaultChecked={!!sp.arsiv} className="accent-lime" /> Yalnızca arşiv</label>
      <button className="btn-ghost">Filtrele</button>
    </form>
  );
  if (events.length === 0) return <>{filter}<Empty>Bu filtreye uygun etkinlik yok.</Empty></>;
  return (
    <>{filter}<ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((e) => {
        const color = e.themes[0]?.primaryColor ?? "#7c3aed";
        return (
          <li key={e.id}>
            <Link href={`/etkinlik/${e.slug}`} className="group surface relative block overflow-hidden p-6 transition hover:-translate-y-1">
              <div aria-hidden className="absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-40 blur-2xl" style={{ background: color }} />
              <p className="font-pixel text-4xl text-ink/15">{e.year}</p>
              <h2 className="relative mt-2 font-display text-2xl font-bold group-hover:text-lime">{e.name}</h2>
              <div className="relative mt-4"><Badge tone={e.status === "ARCHIVED" ? "muted" : "lime"}>{e.status === "ARCHIVED" ? "Arşiv" : "Aktif"}</Badge></div>
            </Link>
          </li>
        );
      })}
    </ul></>
  );
}

export default function Page(props: PageProps<"/etkinlikler">) {
  return (
    <>
      <SiteHeader />
      <PageShell wide eyebrow="Dünya haritası" title="Etkinlikler">
        <Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><List searchParams={props.searchParams as Promise<{ yil?: string; arsiv?: string; q?: string }>} /></Suspense>
      </PageShell>
    </>
  );
}
