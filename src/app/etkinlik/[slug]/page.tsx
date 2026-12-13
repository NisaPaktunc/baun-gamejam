import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { getEventPage } from "@/modules/event/event.service";
import Link from "next/link";
import { Countdown } from "@/components/countdown";
import { SiteHeader, fmtDay } from "@/components/ui";

const PHASE_TR = { APPLICATION: "Başvuru", TRAINING: "Eğitim", JAM: "Game Jam", RESULTS: "Sonuçlar" } as const;

async function EventView({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ onizleme?: string }> }) {
  const [{ slug }, { onizleme }] = await Promise.all([params, searchParams]);
  const e = await getEventPage(await getPrincipal(), slug, onizleme ? Number(onizleme) : undefined).catch((err) => {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  });
  const now = new Date();
  const next = e.phases.find((p) => p.startsAt > now);
  const appPhase = e.phases.find((p) => p.type === "APPLICATION");
  const applyOpen = !!appPhase && appPhase.startsAt <= now && now <= appPhase.endsAt && e.status === "PUBLISHED";
  const primary = e.theme?.primaryColor ?? "#7c3aed";
  const style = { "--event-primary": primary, "--event-secondary": e.theme?.secondaryColor ?? "#c4f542" } as CSSProperties;
  return (
    <main style={style} className="relative z-10 mx-auto w-full max-w-6xl space-y-8 px-4 py-8 lg:px-8">
      {e.isPreview && <p className="pixel-corners bg-lime/15 p-3 font-pixel text-sm text-lime">Ön izleme: tema sürümü {e.theme?.version}</p>}
      <header className="relative overflow-hidden pixel-corners p-8 md:p-12" style={{ background: `radial-gradient(circle at 85% 0%, color-mix(in srgb, var(--event-secondary) 30%, transparent), transparent 55%), linear-gradient(135deg, color-mix(in srgb, var(--event-primary) 70%, #0a0714), #120c24)` }}>
        <p className="eyebrow">{e.year}{e.location && ` · ${e.location}`}</p>
        <h1 className="mt-2 max-w-3xl font-display text-5xl font-bold uppercase leading-[0.9] tracking-tight md:text-7xl">{e.name}</h1>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          {applyOpen && <Link href={`/etkinlik/${e.slug}/basvuru`} className="btn-primary glow-lime">Hemen başvur ▸</Link>}
          <Link href={`/oyunlar?etkinlik=${e.slug}`} className="btn-ghost">Bu etkinliğin oyunları</Link>
          {next && <div className="font-pixel text-sm text-lavender"><Countdown to={next.startsAt.toISOString()} label={`${PHASE_TR[next.type]} başlıyor`} /></div>}
        </div>
      </header>
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="surface p-6 lg:col-span-7"><p className="eyebrow mb-3">Hakkında</p><p className="whitespace-pre-line text-lg leading-relaxed">{e.description}</p>
          {e.rules && <><p className="eyebrow mb-2 mt-6">Kurallar</p><p className="whitespace-pre-line text-muted">{e.rules}</p></>}
        </section>
        {e.phases.length > 0 && (
          <section className="surface p-6 lg:col-span-5">
            <p className="eyebrow mb-4">Takvim</p>
            <ol className="space-y-4 border-l-2 border-dashed border-line pl-5">
              {e.phases.map((p) => {
                const st = p.endsAt <= now ? "done" : p.startsAt <= now ? "now" : "next";
                return (
                  <li key={p.type} className={`relative ${st === "done" ? "opacity-60" : ""}`}>
                    <span aria-hidden className={`absolute -left-[27px] top-1 h-3 w-3 ${st === "now" ? "bg-lime" : st === "done" ? "bg-violet" : "bg-bg-2 ring-1 ring-line"}`} />
                    <p className="font-semibold">{PHASE_TR[p.type]}{st === "now" && <span className="font-pixel text-xs text-lime"> · ŞU AN</span>}</p>
                    <p className="text-sm text-muted">{fmtDay.format(p.startsAt)} – {fmtDay.format(p.endsAt)}</p>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
        {e.faqs.length > 0 && (
          <section className="surface p-6 lg:col-span-7">
            <p className="eyebrow mb-3">Sıkça sorulan sorular</p>
            {e.faqs.map((f) => (
              <details key={f.id} className="border-b border-line py-3 last:border-0"><summary className="cursor-pointer font-semibold marker:text-lime">{f.question}</summary><p className="mt-2 text-muted">{f.answer}</p></details>
            ))}
          </section>
        )}
        {e.sponsors.length > 0 && (
          <section className="surface p-6 lg:col-span-5">
            <p className="eyebrow mb-3">Sponsorlar</p>
            <ul className="flex flex-wrap gap-2">{e.sponsors.map((s) => <li key={s.id} className="pixel-corners bg-bg-2 px-3 py-2">{s.url ? <a href={s.url} rel="noopener noreferrer nofollow" target="_blank" className="hover:text-lime">{s.name}</a> : s.name}</li>)}</ul>
          </section>
        )}
      </div>
    </main>
  );
}

export default function Page(props: PageProps<"/etkinlik/[slug]">) {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<p className="p-10 font-pixel text-muted">Yükleniyor…</p>}>
        <EventView params={props.params} searchParams={props.searchParams as Promise<{ onizleme?: string }>} />
      </Suspense>
    </>
  );
}
