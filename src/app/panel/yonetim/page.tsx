import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { managedEvents } from "@/modules/event/event.service";
import { yearComparison } from "@/modules/report/report.service";
import { Badge, Empty, PageShell, Panel, inputCls } from "@/components/ui";
import { can } from "@/lib/authz";
import { MiniForm } from "@/components/mini-form";
import { createEventAction } from "./actions";

export const metadata = { title: "Yönetim" };
const ST: Record<string, { l: string; t: "lime" | "muted" | "violet" }> = { DRAFT: { l: "Taslak", t: "muted" }, PUBLISHED: { l: "Yayında", t: "lime" }, ARCHIVED: { l: "Arşiv", t: "violet" } };

async function List() {
  await requireUserPage();
  const p = await getPrincipal();
  const events = await managedEvents(p);
  const years = events.length ? await yearComparison(p) : [];
  const max = Math.max(1, ...years.map((y) => y.applications));
  const creator = can(p, "event.create");
  return (
    <div className="space-y-6">
    {years.length > 1 && (
      <Panel title="Yıllar arası karşılaştırma">
        <ul className="space-y-3" aria-label="Yıllara göre başvuru, kabul, takım ve oyun sayıları">
          {years.map((y) => (
            <li key={y.year} className="grid grid-cols-[4rem_1fr] items-center gap-3 text-sm">
              <span className="font-pixel text-lg">{y.year}</span>
              <div>
                <div className="flex h-4 gap-0.5"><span className="bg-violet" style={{ width: `${(y.applications / max) * 100}%` }} title={`${y.applications} başvuru`} /><span className="bg-lime" style={{ width: `${(y.accepted / max) * 100}%` }} title={`${y.accepted} kabul`} /></div>
                <p className="mt-1 text-xs text-muted">{y.applications} başvuru · {y.accepted} kabul · {y.trainings} eğitim · {y.teams} takım · {y.games} oyun</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex gap-4 text-xs text-muted"><span><span className="mr-1 inline-block h-2 w-3 bg-violet" />başvuru</span><span><span className="mr-1 inline-block h-2 w-3 bg-lime" />kabul</span></p>
      </Panel>
    )}
    {creator && (
      <Panel title="Yeni etkinlik">
        <MiniForm action={createEventAction} submit="Etkinliği oluştur (taslak)" className="grid gap-3 md:grid-cols-2">
          <input name="name" required minLength={3} placeholder="Ad (ör. BAÜN Game Jam 2028)" className={inputCls} aria-label="Ad" />
          <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="adres (ör. game-jam-2028)" className={inputCls} aria-label="Adres" />
          <input name="year" type="number" required min={2000} max={2100} defaultValue={new Date().getFullYear() + 1} className={inputCls} aria-label="Yıl" />
          <select name="copyFrom" className={inputCls} aria-label="Ayarları kopyala"><option value="">Ayarları kopyalama</option>{events.map((e) => <option key={e.id} value={e.id}>Ayarları kopyala: {e.name}</option>)}</select>
          <input name="location" placeholder="Yer" className={inputCls} aria-label="Yer" />
          <textarea name="description" required rows={2} placeholder="Kısa açıklama" className={`${inputCls} md:col-span-2`} aria-label="Açıklama" />
        </MiniForm>
      </Panel>
    )}
    {!events.length ? <Empty>Yönettiğin bir etkinlik yok.</Empty> : (
    <ul className="grid gap-4 md:grid-cols-2">
      {events.map((e) => (
        <li key={e.id} className="min-w-0">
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
    )}
    </div>
  );
}

export default function Page() {
  return <PageShell eyebrow="Kontrol odası" title="Etkinlik yönetimi"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><List /></Suspense></PageShell>;
}
