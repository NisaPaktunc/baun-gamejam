import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { eventStaff, schedule } from "@/modules/training/training.service";
import { getResults, juryCriteriaFor, missingEvaluations } from "@/modules/jury/jury.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Empty, Panel, Table, fmtDate, inputCls } from "@/components/ui";
import { juryCriteriaAction, sessionAction } from "../actions";

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const [sessions, staff, criteria, missing, results] = await Promise.all([schedule(p, e.id), eventStaff(p, e.id), juryCriteriaFor(p, e.id), missingEvaluations(p, e.id), getResults(p, e.id)]);
  const rows = [...criteria, ...Array(Math.max(0, 6 - criteria.length)).fill(null)].slice(0, 6);
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Panel title="Yeni eğitim oturumu" className="lg:col-span-5">
        <MiniForm action={sessionAction} submit="Oturumu ekle" className="space-y-3">
          <input type="hidden" name="eventId" value={e.id} />
          <input name="title" required minLength={3} placeholder="Başlık" className={inputCls} aria-label="Başlık" />
          <input name="location" required minLength={2} placeholder="Yer (ör. Mühendislik B-201)" className={inputCls} aria-label="Yer" />
          <div className="grid gap-2 sm:grid-cols-2">
            <label><span className="eyebrow">Başlangıç</span><input type="datetime-local" name="startsAt" required className={inputCls} /></label>
            <label><span className="eyebrow">Süre (dk)</span><input type="number" name="plannedMinutes" required min={15} max={720} defaultValue={120} className={inputCls} /></label>
          </div>
          <textarea name="description" rows={2} placeholder="Açıklama" className={inputCls} aria-label="Açıklama" />
          <fieldset className="space-y-1 text-sm">
            <legend className="eyebrow mb-1">Görevliler</legend>
            {!staff.length && <p className="text-muted">Etkinlikte eğitmen rolü olan kimse yok.</p>}
            {staff.map((x) => (
              <label key={x.user.id} className="flex items-center gap-2"><input type="checkbox" name="staff" value={`${x.user.id}:${x.role === "INSTRUCTOR" ? "INSTRUCTOR" : "ASSISTANT"}`} className="accent-lime" />{x.user.fullName} <span className="text-muted">· {x.role === "INSTRUCTOR" ? "Eğitmen" : "Yardımcı"}</span></label>
            ))}
          </fieldset>
        </MiniForm>
      </Panel>
      <Panel title="Program" className="lg:col-span-7">
        {!sessions.length ? <Empty>Henüz oturum yok.</Empty> : (
          <ul className="divide-y divide-line">
            {sessions.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1"><span className="font-semibold">{x.title}</span><span className="block text-xs text-muted">{fmtDate.format(x.startsAt)} · {x.location} · {x.plannedMinutes} dk · {x.staff.length} görevli</span></span>
                <Link href={`/panel/egitim/${x.id}`} className="font-pixel text-xs text-lime">Yoklama ▸</Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Jüri kriterleri (değerlendirme başlayınca kilitlenir)" className="lg:col-span-7">
        <MiniForm action={juryCriteriaAction} submit="Kriterleri kaydet" className="space-y-2">
          <input type="hidden" name="eventId" value={e.id} />
          <div className="grid grid-cols-[1fr_5rem_4rem_4rem] gap-2 font-pixel text-[0.6rem] uppercase text-muted"><span>Kriter</span><span>Ağırlık</span><span>Min</span><span>Maks</span></div>
          {rows.map((c, i) => (
            <div key={i} className="grid grid-cols-[1fr_5rem_4rem_4rem] gap-2">
              <input name={`n${i}`} defaultValue={c?.name} placeholder={i === 0 ? "ör. Temaya uygunluk" : ""} className={inputCls} aria-label={`Kriter ${i + 1}`} />
              <input name={`w${i}`} type="number" step="0.5" min={0} defaultValue={c?.weight ?? 1} className={inputCls} aria-label="Ağırlık" />
              <input name={`min${i}`} type="number" min={0} defaultValue={c?.minScore ?? 0} className={inputCls} aria-label="Min" />
              <input name={`max${i}`} type="number" max={100} defaultValue={c?.maxScore ?? 10} className={inputCls} aria-label="Maks" />
            </div>
          ))}
        </MiniForm>
      </Panel>
      <Panel title={`Eksik değerlendirmeler · ${missing.length}`} className="lg:col-span-5">
        <Table head={["Jüri", "Oyun"]} empty="Eksik yok." rows={missing.slice(0, 30).map((m) => [m.jury, m.game])} />
      </Panel>
      <Panel title={`Sıralama ${results.announced ? "(açıklandı)" : "(yalnızca yönetim görür)"}`} className="lg:col-span-12">
        <Table head={["#", "Oyun", "Takım", "Değerlendirme", "Puan"]} empty="Henüz gönderilmiş değerlendirme yok."
          rows={results.ranking.map((r) => [<span key="r" className="font-pixel text-lime">{r.rank}</span>, r.title, r.team, r.evaluations, r.score])} />
        {results.publicFavorite && <p className="mt-3 text-sm">Halkın favorisi: <Badge tone="lime">{results.ranking.find((r) => r.gameId === results.publicFavorite!.gameId)?.title ?? "-"} · {results.publicFavorite.votes} oy</Badge></p>}
      </Panel>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/egitim-juri">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content params={props.params} /></Suspense></main>;
}
