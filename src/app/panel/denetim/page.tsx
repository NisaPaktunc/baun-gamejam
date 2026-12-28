import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { AUDIT_GROUPS, systemAuditLog } from "@/modules/report/audit-log.service";
import { PageShell, Panel, Table, fmtDate, inputCls } from "@/components/ui";

export const metadata = { title: "İşlem kayıtları" };
type SP = { tur?: string; etkinlik?: string; baslangic?: string; bitis?: string; sayfa?: string };

async function Log({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUserPage();
  const sp = await searchParams;
  const d = await systemAuditLog(await getPrincipal(), { group: sp.tur || undefined, event: sp.etkinlik || undefined, from: sp.baslangic || undefined, to: sp.bitis || undefined, page: sp.sayfa || 1 });
  const qs = (page: number) => `?${new URLSearchParams(Object.entries({ ...sp, sayfa: String(page) }).filter(([, v]) => v) as [string, string][])}`;
  return (
    <Panel>
      <form role="search" className="mb-4 flex flex-wrap items-end gap-3">
        <label><span className="eyebrow">Tür</span><select name="tur" defaultValue={sp.tur ?? ""} className={inputCls}><option value="">Tümü</option>{Object.entries(AUDIT_GROUPS).map(([k, g]) => <option key={k} value={k}>{g.label}</option>)}</select></label>
        <label><span className="eyebrow">Etkinlik</span><select name="etkinlik" defaultValue={sp.etkinlik ?? ""} className={inputCls}><option value="">Tümü</option><option value="genel">Etkinlik dışı</option>{d.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <label><span className="eyebrow">Başlangıç</span><input type="date" name="baslangic" defaultValue={sp.baslangic} className={inputCls} /></label>
        <label><span className="eyebrow">Bitiş</span><input type="date" name="bitis" defaultValue={sp.bitis} className={inputCls} /></label>
        <button className="btn-primary py-2">Filtrele</button>
      </form>
      <p className="mb-3 text-xs font-semibold text-muted">{d.total} kayıt · sayfa {d.page}/{d.pages}</p>
      <Table head={["Zaman", "Kim", "İşlem", "Etkinlik", "Ayrıntı"]} empty="Bu filtreye uyan kayıt yok."
        rows={d.rows.map((r) => [fmtDate.format(r.createdAt), r.actor, <code key="a" className="text-lime">{r.action}</code>, r.event, <span key="m" className="text-xs text-muted">{r.meta ? JSON.stringify(r.meta).slice(0, 120) : "—"}</span>])} />
      <nav className="mt-4 flex gap-2" aria-label="Sayfalar">
        {d.page > 1 && <Link className="btn-ghost" href={qs(d.page - 1)}>← Önceki</Link>}
        {d.page < d.pages && <Link className="btn-ghost" href={qs(d.page + 1)}>Sonraki →</Link>}
      </nav>
    </Panel>
  );
}

export default function Page(props: PageProps<"/panel/denetim">) {
  return <PageShell wide eyebrow="Sistem yönetimi" title="İşlem kayıtları"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Log searchParams={props.searchParams as Promise<SP>} /></Suspense></PageShell>;
}
