import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { managedEvents } from "@/modules/event/event.service";
import { Badge, Empty, PageShell } from "@/components/ui";

export const metadata = { title: "Yönetim" };
const ST: Record<string, { l: string; t: "lime" | "muted" | "violet" }> = { DRAFT: { l: "Taslak", t: "muted" }, PUBLISHED: { l: "Yayında", t: "lime" }, ARCHIVED: { l: "Arşiv", t: "violet" } };

async function List() {
  await requireUserPage();
  const events = await managedEvents(await getPrincipal());
  if (!events.length) return <Empty>Yönettiğin bir etkinlik yok.</Empty>;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {events.map((e) => (
        <li key={e.id}>
          <Link href={`/panel/yonetim/${e.slug}`} className="group surface flex items-center gap-4 p-5 transition hover:-translate-y-0.5">
            <span className="font-pixel text-3xl text-ink/20">{e.year}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-xl font-bold group-hover:text-lime">{e.name}</p>
              <p className="text-sm text-muted">{e._count.applications} başvuru · {e._count.teams} takım</p>
            </div>
            <Badge tone={ST[e.status].t}>{ST[e.status].l}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Page() {
  return <PageShell eyebrow="Kontrol odası" title="Etkinlik yönetimi"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><List /></Suspense></PageShell>;
}
