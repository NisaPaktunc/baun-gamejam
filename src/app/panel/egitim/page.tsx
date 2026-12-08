import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { mySessions } from "@/modules/training/training.service";
import { myPayouts } from "@/modules/training/payout.service";
import { Badge, Empty, PageShell, Panel, Table, fmtDate } from "@/components/ui";

export const metadata = { title: "Eğitimlerim" };
const PS: Record<string, { l: string; t: "lime" | "violet" | "muted" }> = { PENDING: { l: "Bekliyor", t: "muted" }, APPROVED: { l: "Onaylandı", t: "violet" }, PAID: { l: "Ödendi", t: "lime" } };
const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

async function Content() {
  await requireUserPage();
  const p = await getPrincipal();
  const [sessions, payouts] = await Promise.all([mySessions(p), myPayouts(p)]);
  const now = new Date();
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="space-y-3 lg:col-span-7">
        <h2 className="eyebrow">Oturumlar</h2>
        {!sessions.length ? <Empty>Görevli olduğun bir eğitim yok.</Empty> : sessions.map((s) => (
          <Link key={s.id} href={`/panel/egitim/${s.id}`} className="group surface flex flex-wrap items-center gap-3 p-4 transition hover:-translate-y-0.5">
            <div className="min-w-0 flex-1">
              <p className="font-pixel text-[0.65rem] text-muted">{s.event.name} · {fmtDate.format(s.startsAt)} · {s.location}</p>
              <p className="font-display text-lg font-bold group-hover:text-lime">{s.title}</p>
            </div>
            <Badge tone={s.startsAt > now ? "violet" : "muted"}>{s.startsAt > now ? "Yaklaşan" : s.approvedAt ? "Süre onaylı" : "Geçmiş"}</Badge>
            <span className="font-pixel text-xs text-lime">Yoklama ▸</span>
          </Link>
        ))}
      </section>
      <Panel title="Hakedişlerim (yalnızca sen görürsün)" className="lg:col-span-5">
        <Table head={["Eğitim", "Saat", "Tutar", "Durum"]} empty="Henüz hakediş yok."
          rows={payouts.map((x) => [x.session.title, (x.approvedMinutes / 60).toFixed(1), tl.format(Number(x.amount)), <Badge key="s" tone={PS[x.status]?.t}>{PS[x.status]?.l ?? x.status}</Badge>])} />
      </Panel>
    </div>
  );
}

export default function Page() {
  return <PageShell wide eyebrow="Eğitmen üssü" title="Eğitimlerim"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content /></Suspense></PageShell>;
}
