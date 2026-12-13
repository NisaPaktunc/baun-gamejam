import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { juryQueue } from "@/modules/jury/jury.service";
import { Badge, Empty, PageShell } from "@/components/ui";
import { EvaluateForm } from "./evaluate";

export const metadata = { title: "Jüri" };

async function Queue() {
  await requireUserPage();
  const events = await juryQueue(await getPrincipal());
  if (!events.length) return <Empty>Jüri olarak atandığın bir etkinlik yok.</Empty>;
  return (
    <div className="space-y-10">
      {events.map((e) => {
        const done = e.games.filter((g) => g.status === "SUBMITTED").length;
        return (
          <section key={e.id} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">{e.name}</h2>
              <span className="font-pixel text-xs text-muted">{done}/{e.games.length} gönderildi</span>
            </div>
            <div className="xp-bar"><div className="h-full bg-lime" style={{ width: `${e.games.length ? (done / e.games.length) * 100 : 0}%` }} /></div>
            {!e.juryCriteria.length ? <Empty>Organizatör henüz jüri kriterlerini tanımlamadı.</Empty> : !e.games.length ? <Empty>Jüriye sunulmuş oyun yok.</Empty> : (
              <ul className="grid gap-4 lg:grid-cols-2">
                {e.games.map((g) => (
                  <li key={g.id} className="surface p-5">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-pixel text-[0.65rem] text-muted">{g.team.name} · {g.genre}</p>
                        <Link href={`/oyun/${g.slug}`} className="font-display text-xl font-bold hover:text-lime" target="_blank">{g.title} ↗</Link>
                      </div>
                      <Badge tone={g.status === "SUBMITTED" ? "lime" : g.status === "DRAFT" ? "violet" : "muted"}>{g.status === "SUBMITTED" ? "Gönderildi" : g.status === "DRAFT" ? "Taslak" : "Bekliyor"}</Badge>
                    </div>
                    <EvaluateForm gameId={g.id} criteria={e.juryCriteria} scores={g.scores} feedback={g.feedback ?? ""} locked={g.status === "SUBMITTED"} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function Page() {
  return <PageShell wide eyebrow="Jüri masası" title="Değerlendirme"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Queue /></Suspense></PageShell>;
}
