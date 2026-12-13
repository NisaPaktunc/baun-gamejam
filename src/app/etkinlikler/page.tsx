import Link from "next/link";
import { Suspense } from "react";
import { listPublicEvents } from "@/modules/event/event.service";
import { Badge, Empty, PageShell, SiteHeader } from "@/components/ui";

export const metadata = { title: "Etkinlikler" };

async function List() {
  const events = await listPublicEvents();
  if (events.length === 0) return <Empty>Henüz yayınlanmış etkinlik yok.</Empty>;
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
    </ul>
  );
}

export default function Page() {
  return (
    <>
      <SiteHeader />
      <PageShell wide eyebrow="Dünya haritası" title="Etkinlikler">
        <Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><List /></Suspense>
      </PageShell>
    </>
  );
}
