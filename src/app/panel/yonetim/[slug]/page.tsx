import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { eventDashboard } from "@/modules/report/report.service";
import { MiniForm } from "@/components/mini-form";
import { Bars, Panel, Stat, inputCls, toTrInput } from "@/components/ui";
import { phasesAction, statusAction } from "./actions";

const PH = [["APPLICATION", "Başvuru"], ["TRAINING", "Eğitim"], ["JAM", "Game Jam"], ["RESULTS", "Sonuçlar"]] as const;
const AS: Record<string, string> = { SUBMITTED: "Gönderildi", UNDER_REVIEW: "İnceleniyor", ACCEPTED: "Kabul", WAITLISTED: "Yedek", REJECTED: "Ret", WITHDRAWN: "Geri çekildi" };

type SP = { kategori?: string; sinif?: string; fakulte?: string };

async function Overview({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SP> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const sp = await searchParams;
  const d = await eventDashboard(p, e.id, { category: sp.kategori, grade: sp.sinif || undefined, facultyId: sp.fakulte });
  const f = d.filter;
  const qs = new URLSearchParams(Object.entries({ event: e.id, kategori: f.category, sinif: f.grade ? String(f.grade) : undefined, fakulte: f.facultyId }).filter((x): x is [string, string] => !!x[1])).toString();
  const a = d.applications;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Başvuru" value={d.applications.all} sub={`Kontenjan ${d.applications.quotas.programmer} yazılımcı / ${d.applications.quotas.designer} tasarımcı`} />
        <Stat label="Eğitim" value={`${d.training.sessions} oturum`} sub={`Ort. devam %${d.training.averageAttendancePercent}`} />
        <Stat label="Takım / teslim" value={`${d.jam.teams} / ${d.jam.finalized}`} sub={`${d.jam.published} yayında`} />
        <Stat label="Jüri" value={`${d.jury.submitted} / ${d.jury.expected}`} sub="tamamlanan değerlendirme" />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Panel title="Başvurular kimlerden geliyor?" className="lg:col-span-12">
          <form role="search" className="mb-5 flex flex-wrap items-end gap-3">
            <label><span className="eyebrow">Rol</span><select name="kategori" defaultValue={f.category ?? ""} className={inputCls}><option value="">Tümü</option><option value="PROGRAMMER">Yazılımcı</option><option value="DESIGNER">Tasarımcı</option></select></label>
            <label><span className="eyebrow">Sınıf</span><select name="sinif" defaultValue={f.grade ?? ""} className={inputCls}><option value="">Tümü</option>{[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>{g}. sınıf</option>)}</select></label>
            <label><span className="eyebrow">Fakülte</span><select name="fakulte" defaultValue={f.facultyId ?? ""} className={inputCls}><option value="">Tümü</option>{f.faculties.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <button className="btn-primary py-2">Filtrele</button>
            {f.labels.length > 0 && <Link href={`/panel/yonetim/${e.slug}`} className="btn-ghost">Temizle</Link>}
          </form>
          {f.labels.length > 0 && <p className="mb-5 text-sm" role="status"><span className="font-semibold">{f.labels.join(" · ")}</span> filtresi: {d.applications.all} başvurudan {d.applications.total} tanesi. İndirilen başvuru raporları da bu filtreyi kullanır.</p>}
          <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
            {([
              ["Durum", Object.entries(a.byStatus).map(([k, n]) => [AS[k] ?? k, Number(n)])],
              ["Rol", Object.entries(a.byCategory).map(([k, n]) => [k === "PROGRAMMER" ? "Yazılımcı" : "Tasarımcı", Number(n)])],
              ["Fakülte", Object.entries(a.byFaculty).sort((x, y) => y[1] - x[1])],
              ["Sınıf", Object.entries(a.byGrade).sort().map(([k, n]) => [`${k}. sınıf`, Number(n)])],
            ] as [string, [string, number][]][]).map(([title, data]) => (
              <section key={title}><h3 className="mb-2 font-semibold">{title}</h3><Bars data={data} empty="Henüz başvuru yok." /></section>
            ))}
          </div>
          <p className="mt-5 text-sm text-muted">Daha önceki bir etkinliğe de başvurmuş kişi: <span className="font-semibold text-ink">{a.repeatApplicants}</span></p>
          <details className="mt-4 border-t border-line pt-4">
            <summary className="cursor-pointer text-sm font-semibold">Raporları indir</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="btn-ghost" href={`/api/export/rapor-pdf?${qs}`}>Rapor PDF</a>
              <a className="btn-ghost" href={`/api/export/rapor?${qs}`}>Rapor CSV</a>
              <a className="btn-ghost" href={`/api/export/basvurular?${qs}`}>Başvurular CSV</a>
              <a className="btn-ghost" href={`/api/export/hakedis?event=${e.id}`}>Eğitmen ücretleri CSV</a>
              <a className="btn-ghost" href={`/api/export/butce?event=${e.id}`}>Bütçe CSV</a>
            </div>
          </details>
        </Panel>
        <Panel title="Aşamalar (Türkiye saati)" className="lg:col-span-8">
          <MiniForm action={phasesAction} submit="Takvimi kaydet" className="space-y-3">
            <input type="hidden" name="eventId" value={e.id} />
            {PH.map(([type, label]) => {
              const ph = e.phases.find((x) => x.type === type);
              return (
                <div key={type} className="grid items-center gap-2 sm:grid-cols-[5rem_minmax(0,1fr)_minmax(0,1fr)]">
                  <span className="text-xs font-semibold text-muted">{label}</span>
                  <input type="datetime-local" name={`${type}.start`} defaultValue={toTrInput(ph?.startsAt)} aria-label={`${label} başlangıç`} className={inputCls} />
                  <input type="datetime-local" name={`${type}.end`} defaultValue={toTrInput(ph?.endsAt)} aria-label={`${label} bitiş`} className={inputCls} />
                </div>
              );
            })}
          </MiniForm>
        </Panel>
        <Panel title="Yayın durumu" className="lg:col-span-4">
          <MiniForm action={statusAction} submit="Durumu güncelle" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="eventId" value={e.id} />
            <select name="status" defaultValue={e.status} className={`${inputCls} w-auto!`} aria-label="Durum">
              <option value="DRAFT">Taslak</option><option value="PUBLISHED">Yayında</option><option value="ARCHIVED">Arşiv</option>
            </select>
          </MiniForm>
        </Panel>
      </div>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Overview params={props.params} searchParams={props.searchParams as Promise<SP>} /></Suspense></main>;
}
