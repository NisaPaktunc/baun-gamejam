import { Suspense } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { eventTickets, getJamInfo, jamOverview } from "@/modules/jam/jam.service";
import { TicketList } from "@/components/tickets";
import { MiniForm } from "@/components/mini-form";
import { Badge, Panel, Table, fmtDate, inputCls, toTrInput } from "@/components/ui";
import { extendAction, themeAction } from "../actions";

async function Jam({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const [info, teams, tickets] = await Promise.all([getJamInfo(p, e.id).catch(() => null), jamOverview(p, e.id), eventTickets(p, e.id)]);
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Panel title="Tema (açıklanana kadar katılımcılardan gizli)" className="lg:col-span-6">
        {info && <p className="mb-3 text-sm">Mevcut: <span className="font-semibold text-lime">{info.theme}</span> · {info.revealed ? "açıklandı" : `açıklanma ${fmtDate.format(info.revealAt)}`} · bitiş {fmtDate.format(info.deadline)}</p>}
        <MiniForm action={themeAction} submit="Temayı kaydet" className="space-y-3">
          <input type="hidden" name="eventId" value={e.id} />
          <input name="theme" required minLength={2} maxLength={200} defaultValue={info?.theme ?? ""} placeholder="Tema" className={inputCls} aria-label="Tema" />
          <div className="grid gap-2 sm:grid-cols-2">
            <label><span className="eyebrow">Açıklanma</span><input type="datetime-local" name="revealAt" required defaultValue={toTrInput(info?.revealAt)} className={inputCls} /></label>
            <label><span className="eyebrow">Teslim bitişi</span><input type="datetime-local" name="submissionEnd" required defaultValue={toTrInput(info?.submissionEnd)} className={inputCls} /></label>
          </div>
        </MiniForm>
      </Panel>
      <Panel title="Süre uzatma" className="lg:col-span-6">
        <MiniForm action={extendAction} submit="Süreyi uzat" confirm="Teslim süresi uzatılsın ve katılımcılara bildirilsin mi?" className="space-y-3">
          <input type="hidden" name="eventId" value={e.id} />
          <label className="block"><span className="eyebrow">Yeni bitiş</span><input type="datetime-local" name="until" required className={inputCls} /></label>
          <input name="reason" required minLength={5} placeholder="Gerekçe (kayda geçer)" className={inputCls} aria-label="Gerekçe" />
        </MiniForm>
      </Panel>
      <Panel title="Takım izleme" className="lg:col-span-12">
        <Table head={["Takım", "Üye", "Görev", "Devlog", "Açık talep", "Sürüm", "Durum"]} empty="Henüz takım yok."
          rows={teams.map((t) => [
            <span key="n" className="font-semibold">{t.name}</span>, t.members, `${t.tasksDone}/${t.tasksTotal}`, t.devlogs,
            t.openTickets ? <Badge key="o" tone="danger">{t.openTickets}</Badge> : 0, t.versions,
            <Badge key="s" tone={t.finalized ? "lime" : t.submitted ? "violet" : "muted"}>{t.finalized ? "Jüriye sunuldu" : t.submitted ? "Teslim var" : "Teslim yok"}</Badge>,
          ])} />
      </Panel>
      <Panel title={`Destek talepleri (mentor çağrıları) · ${tickets.filter((t) => t.status !== "RESOLVED").length} açık`} className="lg:col-span-12">
        <TicketList tickets={tickets} />
      </Panel>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/jam">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Jam params={props.params} /></Suspense></main>;
}
