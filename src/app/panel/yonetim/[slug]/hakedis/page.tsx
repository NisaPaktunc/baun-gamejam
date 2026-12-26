import { Suspense } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { payoutBoard, payoutReport } from "@/modules/training/payout.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Panel, Stat, Table, fmtDate, inputCls } from "@/components/ui";
import { approveDurationAction, correctPayoutAction, feeRateAction, payoutStatusAction } from "./actions";

const tl = (n: number) => `₺${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ST: Record<string, { l: string; t: "lime" | "violet" | "muted" }> = { PENDING: { l: "Bekliyor", t: "muted" }, APPROVED: { l: "Onaylandı", t: "violet" }, PAID: { l: "Ödendi", t: "lime" } };
const ROLE: Record<string, string> = { INSTRUCTOR: "Eğitmen", ASSISTANT: "Yardımcı" };

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const [b, rep] = await Promise.all([payoutBoard(p, e.id), payoutReport(p, e.id)]);
  const pending = b.sessions.filter((s) => !s.approvedAt);
  const sum = (st: string) => b.payouts.filter((x) => x.status === st).reduce((a, x) => a + x.amount, 0);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Toplam eğitim maliyeti" value={tl(rep.total.toNumber())} sub="bütçeye gider olarak yansır" />
        <Stat label="Bekleyen" value={tl(sum("PENDING"))} /><Stat label="Onaylı" value={tl(sum("APPROVED"))} /><Stat label="Ödenen" value={tl(sum("PAID"))} />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Panel title="Ücret tarifeleri (değişiklik yeni kayıt; eski onaylılar korunur)" className="lg:col-span-7">
          <MiniForm action={feeRateAction} submit="Tarife ekle" className="mb-4 grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="eventId" value={e.id} />
            <select name="staffRole" className={inputCls} aria-label="Rol"><option value="INSTRUCTOR">Eğitmen</option><option value="ASSISTANT">Yardımcı eğitmen</option></select>
            <input name="hourlyRate" type="number" min={0} step="0.01" required placeholder="Saatlik ücret ₺" className={inputCls} aria-label="Saatlik ücret" />
            <select name="userId" className={inputCls} aria-label="Kişi"><option value="">Tüm kişiler</option>{b.staff.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</select>
            <select name="sessionId" className={inputCls} aria-label="Eğitim"><option value="">Tüm eğitimler</option>{b.sessions.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select>
          </MiniForm>
          <Table head={["Rol", "Kapsam", "Saatlik", "Geçerlilik"]} rows={b.rates.map((r) => [ROLE[r.staffRole], [r.userName, r.sessionTitle].filter(Boolean).join(" · ") || "Etkinlik varsayılanı", tl(r.hourlyRate), fmtDate.format(r.validFrom)])} />
        </Panel>
        <Panel title={`Süre onayı bekleyen oturumlar · ${pending.length}`} className="lg:col-span-5">
          {!pending.length ? <p className="text-muted">Tüm oturumların süresi onaylandı.</p> : (
            <ul className="space-y-3">
              {pending.map((s) => (
                <li key={s.id} className="pixel-corners bg-bg-2 p-3">
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-xs text-muted">{fmtDate.format(s.startsAt)} · planlanan {s.plannedMinutes} dk · {s.staffNames.join(", ") || "görevli yok"}</p>
                  <MiniForm action={approveDurationAction} submit="Süreyi onayla" className="mt-2 flex items-center gap-2">
                    <input type="hidden" name="sessionId" value={s.id} />
                    <input name="actualMinutes" type="number" min={0} max={720} defaultValue={s.actualMinutes ?? s.plannedMinutes} className={`${inputCls} w-28!`} aria-label="Gerçekleşen dakika" />
                  </MiniForm>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Hakedişler" className="lg:col-span-12" actions={<a href={`/api/export/hakedis?event=${e.id}`} className="btn-ghost">Rapor CSV</a>}>
          <Table head={["Eğitim", "Kişi", "Süre", "Tarife", "Tutar", "Durum", "İşlem"]}
            rows={b.payouts.map((x) => [
              x.session.title, <span key="u">{x.user.fullName}<span className="block text-xs text-muted">{ROLE[x.staffRole]}</span></span>,
              <span key="m">{x.approvedMinutes} dk{x.adjustments.map((a) => <span key={a.id} className="block text-xs text-muted">düzeltme: {a.oldMinutes}→{a.newMinutes} dk · {a.reason}</span>)}</span>,
              tl(x.rateSnapshot), tl(x.amount), <Badge key="s" tone={ST[x.status].t}>{ST[x.status].l}</Badge>,
              <div key="a" className="flex flex-col gap-2">
                {x.status !== "PAID" && (
                  <MiniForm action={payoutStatusAction} submit={x.status === "PENDING" ? "Onayla" : "Ödendi işaretle"} ghost className="flex"><input type="hidden" name="payoutId" value={x.id} /><input type="hidden" name="status" value={x.status === "PENDING" ? "APPROVED" : "PAID"} /></MiniForm>
                )}
                {x.status !== "PAID" && (
                  <details><summary className="cursor-pointer text-xs font-semibold text-lavender">Süre düzelt</summary>
                    <MiniForm action={correctPayoutAction} submit="Düzelt" ghost className="mt-2 flex flex-wrap gap-2">
                      <input type="hidden" name="payoutId" value={x.id} />
                      <input name="newMinutes" type="number" min={0} max={720} defaultValue={x.approvedMinutes} className={`${inputCls} w-24!`} aria-label="Yeni dakika" />
                      <input name="reason" required minLength={5} placeholder="Gerekçe" className={`${inputCls} w-44!`} aria-label="Gerekçe" />
                    </MiniForm>
                  </details>
                )}
              </div>,
            ])} />
        </Panel>
      </div>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/hakedis">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content params={props.params} /></Suspense></main>;
}
