import { Suspense } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { eventDashboard } from "@/modules/report/report.service";
import { MiniForm } from "@/components/mini-form";
import { Panel, Stat, inputCls, toTrInput } from "@/components/ui";
import { certificatesAction, phasesAction, statusAction } from "./actions";

const PH = [["APPLICATION", "Başvuru"], ["TRAINING", "Eğitim"], ["JAM", "Game Jam"], ["RESULTS", "Sonuçlar"]] as const;
const AS: Record<string, string> = { SUBMITTED: "Gönderildi", UNDER_REVIEW: "İnceleniyor", ACCEPTED: "Kabul", WAITLISTED: "Yedek", REJECTED: "Ret", WITHDRAWN: "Geri çekildi" };

async function Overview({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const d = await eventDashboard(p, e.id);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Başvuru" value={d.applications.total} sub={`Kontenjan ${d.applications.quotas.programmer} yazılımcı / ${d.applications.quotas.designer} tasarımcı`} />
        <Stat label="Eğitim" value={`${d.training.sessions} oturum`} sub={`Ort. devam %${d.training.averageAttendancePercent}`} />
        <Stat label="Takım / teslim" value={`${d.jam.teams} / ${d.jam.finalized}`} sub={`${d.jam.published} yayında`} />
        <Stat label="Jüri" value={`${d.jury.submitted} / ${d.jury.expected}`} sub="tamamlanan değerlendirme" />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Panel title="Başvuru dağılımı" className="lg:col-span-5">
          <ul className="space-y-2">
            {Object.entries(d.applications.byStatus).map(([k, n]) => (
              <li key={k} className="flex items-center gap-3"><span className="w-28 text-sm text-muted">{AS[k] ?? k}</span><span className="h-3 bg-violet" style={{ width: `${Math.max(4, (Number(n) / Math.max(1, d.applications.total)) * 100)}%` }} /><span className="font-pixel text-xs">{String(n)}</span></li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <a className="btn-ghost" href={`/api/export/rapor-pdf?event=${e.id}`}>Rapor PDF</a>
            <a className="btn-ghost" href={`/api/export/rapor?event=${e.id}`}>Rapor CSV</a>
            <a className="btn-ghost" href={`/api/export/basvurular?event=${e.id}`}>Başvurular CSV</a>
            <a className="btn-ghost" href={`/api/export/hakedis?event=${e.id}`}>Hakediş CSV</a>
            <a className="btn-ghost" href={`/api/export/butce?event=${e.id}`}>Bütçe CSV</a>
          </div>
        </Panel>
        <Panel title="Aşamalar (Türkiye saati)" className="lg:col-span-7">
          <MiniForm action={phasesAction} submit="Takvimi kaydet" className="space-y-3">
            <input type="hidden" name="eventId" value={e.id} />
            {PH.map(([type, label]) => {
              const ph = e.phases.find((x) => x.type === type);
              return (
                <div key={type} className="grid items-center gap-2 sm:grid-cols-[7rem_1fr_1fr]">
                  <span className="font-pixel text-xs uppercase text-muted">{label}</span>
                  <input type="datetime-local" name={`${type}.start`} defaultValue={toTrInput(ph?.startsAt)} aria-label={`${label} başlangıç`} className={inputCls} />
                  <input type="datetime-local" name={`${type}.end`} defaultValue={toTrInput(ph?.endsAt)} aria-label={`${label} bitiş`} className={inputCls} />
                </div>
              );
            })}
          </MiniForm>
        </Panel>
        <Panel title="Yayın durumu" className="lg:col-span-5">
          <MiniForm action={statusAction} submit="Durumu güncelle" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="eventId" value={e.id} />
            <select name="status" defaultValue={e.status} className={`${inputCls} w-auto!`} aria-label="Durum">
              <option value="DRAFT">Taslak</option><option value="PUBLISHED">Yayında</option><option value="ARCHIVED">Arşiv</option>
            </select>
          </MiniForm>
        </Panel>
        <Panel title="Belgeler" className="lg:col-span-7">
          <p className="mb-3 text-sm text-muted">Devam eşiği (%{e.settings.certificates.participantMinAttendancePercent}) ve teslim koşulunu sağlayan katılımcılara, eğitmen ve jürilere belgeleri düzenler. Var olan belgeler tekrar oluşturulmaz.</p>
          <MiniForm action={certificatesAction} submit="Belgeleri düzenle" confirm="Belgeler düzenlensin mi?" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="eventId" value={e.id} />
          </MiniForm>
        </Panel>
      </div>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Overview params={props.params} /></Suspense></main>;
}
