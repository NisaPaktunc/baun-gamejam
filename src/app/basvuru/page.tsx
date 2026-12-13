import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { listOpenApplicationEvents } from "@/modules/event/event.service";
import { Empty, PageShell, SiteHeader, fmtDate } from "@/components/ui";

export const metadata = { title: "Başvur" };

/** Kısa başvuru adresi: tek açık etkinlik varsa doğrudan formuna, birden çoksa seçime yönlendirir. */
async function View() {
  await connection();
  const events = await listOpenApplicationEvents();
  if (events.length === 1) redirect(`/etkinlik/${events[0].slug}/basvuru`);
  if (events.length === 0)
    return <Empty action={<Link href="/etkinlikler" className="btn-ghost">Etkinliklere göz at</Link>}>Şu an başvurusu açık bir etkinlik yok. Takvim için etkinlik sayfalarına bakabilirsin.</Empty>;
  return (
    <ul className="grid gap-5 sm:grid-cols-2">
      {events.map((e) => (
        <li key={e.id}>
          <Link href={`/etkinlik/${e.slug}/basvuru`} className="surface group block p-6 transition hover:-translate-y-1">
            <p className="eyebrow">{e.year}</p>
            <h2 className="mt-1 font-display text-2xl font-bold group-hover:text-lime">{e.name}</h2>
            {e.phases[0] && <p className="mt-2 text-sm text-muted">Son başvuru: {fmtDate.format(e.phases[0].endsAt)}</p>}
            <p className="mt-4 font-pixel text-sm text-lime">Başvur ▸</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <>
      <SiteHeader />
      <PageShell eyebrow="Başvuru" title="Hangi etkinliğe başvuruyorsun?">
        <Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><View /></Suspense>
      </PageShell>
    </>
  );
}
