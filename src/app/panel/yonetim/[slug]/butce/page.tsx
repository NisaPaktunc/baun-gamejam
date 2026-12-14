import { Suspense } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { budgetBoard, budgetSummary, logistics } from "@/modules/budget/budget.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Panel, Stat, Table, fmtDate, fmtDay, inputCls } from "@/components/ui";
import { entryAction, inventoryAction, mealAction, removeEntryAction, taskAction, taskStatusAction } from "./actions";

const tl = (n: number | { toNumber(): number }) => `₺${(typeof n === "number" ? n : n.toNumber()).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const TASK: Record<string, { l: string; t: "lime" | "violet" | "muted" }> = { TODO: { l: "Yapılacak", t: "muted" }, IN_PROGRESS: { l: "Sürüyor", t: "violet" }, DONE: { l: "Bitti", t: "lime" } };

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const [sum, board, log] = await Promise.all([budgetSummary(p, e.id), budgetBoard(p, e.id), logistics(p, e.id)]);
  const hidden = <input type="hidden" name="eventId" value={e.id} />;
  const teamName = (id: string | null) => board.teams.find((t) => t.id === id)?.name ?? "—";
  const orgName = (id: string) => board.organizers.find((o) => o.id === id)?.fullName ?? "—";
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Gelir" value={tl(sum.income)} sub={`Sponsor nakdi ${tl(sum.sponsorCash)}`} />
        <Stat label="Gider" value={tl(sum.expense)} sub={`Eğitmen ücretleri ${tl(sum.trainingCost)}`} />
        <Stat label="Bakiye" value={<span className={sum.balance.isNegative() ? "text-danger" : "text-lime"}>{tl(sum.balance)}</span>} />
        <Stat label="Ayni katkı" value={sum.inKind.length} sub={sum.inKind.map((x) => x.name).join(", ") || "—"} />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Panel title="Kategori bazlı maliyet raporu" className="lg:col-span-5" actions={<a href={`/api/export/butce?event=${e.id}`} className="btn-ghost">CSV</a>}>
          <Table head={["Kategori", "Gelir", "Gider"]} rows={Object.entries(sum.byCategory).map(([k, v]) => [k, tl(v.income), tl(v.expense)])} />
        </Panel>
        <Panel title="Gelir / gider kaydı" className="lg:col-span-7">
          <MiniForm action={entryAction} submit="Kaydet" className="mb-4 grid gap-2 sm:grid-cols-3">
            {hidden}
            <select name="type" className={inputCls} aria-label="Tür"><option value="EXPENSE">Gider</option><option value="INCOME">Gelir</option></select>
            <input name="category" required minLength={2} placeholder="Kategori (Yemek, Ulaşım…)" className={inputCls} aria-label="Kategori" />
            <input name="amount" type="number" min={0.01} step="0.01" required placeholder="Tutar ₺" className={inputCls} aria-label="Tutar" />
            <input name="date" type="date" required className={inputCls} aria-label="Tarih" />
            <select name="sponsorId" className={inputCls} aria-label="Sponsor"><option value="">Sponsor yok</option>{board.sponsors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <input name="note" placeholder="Not" className={inputCls} aria-label="Not" />
          </MiniForm>
          <Table head={["Tarih", "Tür", "Kategori", "Tutar", ""]} empty="Kayıt yok."
            rows={board.entries.map((x) => [fmtDay.format(x.date), <Badge key="t" tone={x.type === "INCOME" ? "lime" : "danger"}>{x.type === "INCOME" ? "Gelir" : "Gider"}</Badge>, <span key="c">{x.category}{x.sponsor && <span className="block text-xs text-muted">{x.sponsor.name}</span>}</span>, tl(x.amount),
              <MiniForm key="d" action={removeEntryAction} submit="Sil" ghost confirm="Kayıt silinsin mi?" className="flex">{hidden}<input type="hidden" name="id" value={x.id} /></MiniForm>])} />
        </Panel>
        <Panel title="Envanter ve alan tahsisi" className="lg:col-span-6">
          <MiniForm action={inventoryAction} submit="Ekle" className="mb-4 grid gap-2 sm:grid-cols-2">
            {hidden}
            <input name="name" required minLength={2} placeholder="Malzeme" className={inputCls} aria-label="Malzeme" />
            <input name="quantity" type="number" min={0} required placeholder="Adet" className={inputCls} aria-label="Adet" />
            <select name="assignedTeamId" className={inputCls} aria-label="Takım"><option value="">Takıma atanmadı</option>{board.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <input name="location" placeholder="Alan / yer (ör. Lab 2)" className={inputCls} aria-label="Yer" />
          </MiniForm>
          <Table head={["Malzeme", "Adet", "Takım", "Yer"]} rows={log.inventory.map((i) => [i.name, i.quantity, teamName(i.assignedTeamId), i.location ?? "—"])} />
        </Panel>
        <Panel title="Yemek planı" className="lg:col-span-6">
          <MiniForm action={mealAction} submit="Ekle" className="mb-4 grid gap-2 sm:grid-cols-2">
            {hidden}
            <input name="date" type="datetime-local" required className={inputCls} aria-label="Tarih" />
            <input name="meal" required minLength={2} placeholder="Öğün" className={inputCls} aria-label="Öğün" />
            <input name="headcount" type="number" min={0} required placeholder="Kişi" className={inputCls} aria-label="Kişi sayısı" />
            <input name="note" placeholder="Not (vejetaryen vb.)" className={inputCls} aria-label="Not" />
          </MiniForm>
          <Table head={["Zaman", "Öğün", "Kişi", "Not"]} rows={log.meals.map((m) => [fmtDate.format(m.date), m.meal, m.headcount, m.note ?? "—"])} />
        </Panel>
        <Panel title="Organizatör görev dağılımı" className="lg:col-span-12">
          <MiniForm action={taskAction} submit="Görev ata" className="mb-4 grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
            {hidden}
            <input name="title" required minLength={2} placeholder="Görev" className={inputCls} aria-label="Görev" />
            <select name="assigneeId" required className={inputCls} aria-label="Sorumlu">{board.organizers.map((o) => <option key={o.id} value={o.id}>{o.fullName}</option>)}</select>
            <input name="dueAt" type="datetime-local" className={inputCls} aria-label="Son tarih" />
          </MiniForm>
          <Table head={["Görev", "Sorumlu", "Son tarih", "Durum"]} rows={log.tasks.map((t) => [t.title, orgName(t.assigneeId), t.dueAt ? fmtDate.format(t.dueAt) : "—",
            <MiniForm key="s" action={taskStatusAction} submit="Güncelle" ghost className="flex items-center gap-2">{hidden}<input type="hidden" name="id" value={t.id} />
              <select name="status" defaultValue={t.status} className={`${inputCls} w-auto! py-1.5`} aria-label="Durum">{Object.entries(TASK).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select></MiniForm>])} />
        </Panel>
      </div>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/butce">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content params={props.params} /></Suspense></main>;
}
