import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { myApplications } from "@/modules/application/application.service";
import { Badge, Empty, PageShell, STATUS_TR, fmtDate } from "@/components/ui";
import { RespondButtons } from "./respond";

export const metadata = { title: "Başvurularım" };

async function List() {
  await requireUserPage();
  const apps = await myApplications(await getPrincipal());
  if (!apps.length) return <Empty action={<Link href="/etkinlikler" className="btn-primary">Etkinliklere göz at ▸</Link>}>Henüz bir başvurun yok.</Empty>;
  return (
    <ul className="space-y-3">
      {apps.map((a) => {
        const st = STATUS_TR[a.status];
        const inv = a.invitation;
        return (
          <li key={a.id} className="surface flex flex-wrap items-center gap-4 p-5">
            <div className="min-w-0 flex-1">
              <p className="font-pixel text-xs text-muted">{a.event.year} · {a.category === "PROGRAMMER" ? "Yazılımcı" : "Tasarımcı"}</p>
              <Link href={`/etkinlik/${a.event.slug}`} className="font-display text-xl font-bold hover:text-lime">{a.event.name}</Link>
              <p className="text-sm text-muted">Gönderim: {fmtDate.format(a.submittedAt)}</p>
            </div>
            <Badge tone={st?.tone}>{st?.label ?? a.status}</Badge>
            {a.status === "SUBMITTED" && <Link href={`/etkinlik/${a.event.slug}/basvuru`} className="btn-ghost">Düzenle</Link>}
            {inv && (
              <div className="w-full border-t border-line pt-3">
                {inv.status === "PENDING" ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p><span className="text-lime">Kabul edildin!</span> Katılımını {fmtDate.format(inv.deadline)} tarihine kadar onayla.</p>
                    <RespondButtons applicationId={a.id} />
                  </div>
                ) : <p className="text-sm text-muted">Davet: <Badge tone={STATUS_TR[inv.status]?.tone}>{STATUS_TR[inv.status]?.label}</Badge></p>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function Page() {
  return (
    <PageShell eyebrow="Görev kayıtları" title="Başvurularım">
      <Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><List /></Suspense>
    </PageShell>
  );
}
