import { Suspense } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { eventAuditLog } from "@/modules/report/report.service";
import { Panel, Table, fmtDate } from "@/components/ui";

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const rows = await eventAuditLog(p, e.id, { take: 200 });
  return (
    <Panel title="Denetim kaydı (son 200 kritik işlem)">
      <p className="mb-3 text-sm text-muted">Kabul/ret, puan, hakediş, yoklama değişikliği, takım, tema, belge iptali gibi kritik işlemler transaction içinde buraya yazılır. Kayıtlarda şifre, transkript veya iletişim bilgisi tutulmaz.</p>
      <Table head={["Zaman", "Kim", "İşlem", "Kayıt", "Ayrıntı"]} empty="Kayıt yok."
        rows={rows.map((r) => [fmtDate.format(r.createdAt), r.actor, <code key="a" className="text-lime">{r.action}</code>, r.entity, <span key="m" className="text-xs text-muted">{r.meta ? JSON.stringify(r.meta).slice(0, 120) : "—"}</span>])} />
    </Panel>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/denetim">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content params={props.params} /></Suspense></main>;
}
