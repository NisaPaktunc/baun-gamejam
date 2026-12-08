import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { getEventPage } from "@/modules/event/event.service";
import { Countdown } from "@/components/countdown";

const PHASE_TR = { APPLICATION: "Başvuru", TRAINING: "Eğitim", JAM: "Game Jam", RESULTS: "Sonuçlar" } as const;

async function EventView({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ onizleme?: string }> }) {
  const [{ slug }, { onizleme }] = await Promise.all([params, searchParams]);
  const e = await getEventPage(await getPrincipal(), slug, onizleme ? Number(onizleme) : undefined).catch((err) => {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  });
  const next = e.phases.find((p) => p.startsAt > new Date());
  const style = { "--event-primary": e.theme?.primaryColor ?? "#4f46e5", "--event-secondary": e.theme?.secondaryColor ?? "#f59e0b", fontFamily: e.theme?.fontFamily } as CSSProperties;
  return (
    <main style={style} className="mx-auto w-full max-w-4xl space-y-8 p-6">
      {e.isPreview && <p className="rounded bg-amber-100 p-2 text-amber-900">Ön izleme: tema sürümü {e.theme?.version}</p>}
      <header className="rounded-2xl p-8 text-white" style={{ background: "var(--event-primary)" }}>
        <p className="opacity-80">{e.year}</p>
        <h1 className="text-3xl font-bold">{e.name}</h1>
        {e.location && <p className="mt-2">{e.location}</p>}
        {next && <Countdown to={next.startsAt.toISOString()} label={`${PHASE_TR[next.type]} başlıyor`} />}
      </header>
      <section><p className="whitespace-pre-line">{e.description}</p></section>
      {e.phases.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-semibold">Takvim</h2>
          <ul className="space-y-1">
            {e.phases.map((p) => (
              <li key={p.type}>{PHASE_TR[p.type]}: {p.startsAt.toLocaleDateString("tr-TR")} – {p.endsAt.toLocaleDateString("tr-TR")}</li>
            ))}
          </ul>
        </section>
      )}
      {e.faqs.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-semibold">Sıkça sorulan sorular</h2>
          {e.faqs.map((f) => (
            <details key={f.id} className="border-b py-2"><summary className="cursor-pointer font-medium">{f.question}</summary><p className="mt-1">{f.answer}</p></details>
          ))}
        </section>
      )}
      {e.sponsors.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-semibold">Sponsorlar</h2>
          <ul className="flex flex-wrap gap-3">{e.sponsors.map((s) => <li key={s.id} className="rounded border px-3 py-1">{s.url ? <a href={s.url} rel="noopener noreferrer nofollow" target="_blank">{s.name}</a> : s.name}</li>)}</ul>
        </section>
      )}
    </main>
  );
}

export default function Page(props: PageProps<"/etkinlik/[slug]">) {
  return (
    <Suspense fallback={<p className="p-6">Yükleniyor…</p>}>
      <EventView params={props.params} searchParams={props.searchParams as Promise<{ onizleme?: string }>} />
    </Suspense>
  );
}
