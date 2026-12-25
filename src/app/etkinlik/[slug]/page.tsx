/* eslint-disable @next/next/no-img-element -- dosyalar yetki kontrollü API üzerinden gelir */
import { notFound } from "next/navigation";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { db } from "@/lib/db";
import { getEventPage } from "@/modules/event/event.service";
import { getArchive } from "@/modules/archive/archive.service";
import { getResults } from "@/modules/jury/jury.service";
import { MediaView } from "@/components/media-view";
import { Countdown } from "@/components/countdown";
import { SiteHeader, fmtDay } from "@/components/ui";

const PHASE_TR = { APPLICATION: "Başvuru", TRAINING: "Eğitim", JAM: "Game Jam", RESULTS: "Sonuçlar" } as const;
const FONT: Record<string, string> = {
  Inter: "Inter, var(--font-body), system-ui, sans-serif", Poppins: "Poppins, var(--font-body), sans-serif", "Space Grotesk": "var(--font-body), sans-serif",
  Nunito: "Nunito, 'Trebuchet MS', sans-serif", Merriweather: "Merriweather, Georgia, 'Times New Roman', serif", "JetBrains Mono": "'JetBrains Mono', ui-monospace, Menlo, monospace",
};
const HERO: Record<string, string> = { centered: "text-center items-center", split: "items-start md:max-w-[70%]", fullbleed: "items-start min-h-[22rem] justify-end" };

async function EventView({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ onizleme?: string }> }) {
  const [{ slug }, { onizleme }] = await Promise.all([params, searchParams]);
  const p = await getPrincipal();
  const e = await getEventPage(p, slug, onizleme ? Number(onizleme) : undefined).catch((err) => {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  });
  const now = new Date();
  const archived = e.status === "ARCHIVED";
  const [archive, results, games, people] = await Promise.all([
    archived ? getArchive(slug) : null,
    getResults(p, e.id).then((r) => (r.announced ? r : null)).catch(() => null),
    db.game.findMany({ where: { eventId: e.id, isPublished: true }, orderBy: { title: "asc" }, take: 8, select: { slug: true, title: true, genre: true, coverFileId: true, team: { select: { name: true } } } }),
    db.roleAssignment.findMany({ where: { eventId: e.id, role: { in: ["ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR"] } }, select: { role: true, user: { select: { fullName: true } } } }),
  ]);
  const next = e.phases.find((ph) => ph.startsAt > now);
  const appPhase = e.phases.find((ph) => ph.type === "APPLICATION");
  const applyOpen = !!appPhase && appPhase.startsAt <= now && now <= appPhase.endsAt && e.status === "PUBLISHED";
  const layout = (e.theme?.layout ?? { sections: ["hero", "countdown", "about", "schedule", "sponsors", "faq", "games"], heroStyle: "centered" }) as { sections: string[]; heroStyle: string };
  const on = (k: string) => layout.sections.includes(k);
  const style = { "--event-primary": e.theme?.primaryColor ?? "#7c3aed", "--event-secondary": e.theme?.secondaryColor ?? "#c4f542", fontFamily: FONT[e.theme?.fontFamily ?? "Space Grotesk"] } as CSSProperties;
  const names = (r: string) => people.filter((x) => x.role === r).map((x) => x.user.fullName);

  const blocks: Record<string, ReactNode> = {
    about: (
      <section key="about" className="surface p-6 lg:col-span-7"><p className="eyebrow mb-3">Hakkında</p><p className="whitespace-pre-line text-lg leading-relaxed">{e.description}</p>
        {e.rules && <><p className="eyebrow mb-2 mt-6">Kurallar</p><p className="whitespace-pre-line text-muted">{e.rules}</p></>}
        {e.contact && <p className="mt-4 text-sm text-muted">İletişim: {e.contact}</p>}
      </section>
    ),
    schedule: e.phases.length > 0 && (
      <section key="schedule" className="surface p-6 lg:col-span-5">
        <p className="eyebrow mb-4">Takvim</p>
        <ol className="space-y-4 border-l-2 border-dashed border-line pl-5">
          {e.phases.map((ph) => {
            const st = ph.endsAt <= now ? "done" : ph.startsAt <= now ? "now" : "next";
            return (
              <li key={ph.type} className={`relative ${st === "done" ? "opacity-60" : ""}`}>
                <span aria-hidden className={`absolute -left-[27px] top-1 h-3 w-3 ${st === "now" ? "bg-lime" : st === "done" ? "bg-violet" : "bg-bg-2 ring-1 ring-line"}`} />
                <p className="font-semibold">{PHASE_TR[ph.type]}{st === "now" && <span className="font-pixel text-xs text-lime"> · ŞU AN</span>}</p>
                <p className="text-sm text-muted">{fmtDay.format(ph.startsAt)} – {fmtDay.format(ph.endsAt)}</p>
              </li>
            );
          })}
        </ol>
      </section>
    ),
    instructors: names("INSTRUCTOR").length + names("ASSISTANT_INSTRUCTOR").length > 0 && (
      <section key="instructors" className="surface p-6 lg:col-span-6"><p className="eyebrow mb-3">Eğitmenler</p>
        <ul className="flex flex-wrap gap-2">{[...names("INSTRUCTOR"), ...names("ASSISTANT_INSTRUCTOR")].map((n) => <li key={n} className="pixel-corners bg-bg-2 px-3 py-2">{n}</li>)}</ul></section>
    ),
    organizers: names("ORGANIZER").length > 0 && (
      <section key="organizers" className="surface p-6 lg:col-span-6"><p className="eyebrow mb-3">Organizasyon ekibi</p>
        <ul className="flex flex-wrap gap-2">{names("ORGANIZER").map((n) => <li key={n} className="pixel-corners bg-bg-2 px-3 py-2">{n}</li>)}</ul></section>
    ),
    faq: e.faqs.length > 0 && (
      <section key="faq" className="surface p-6 lg:col-span-7">
        <p className="eyebrow mb-3">Sıkça sorulan sorular</p>
        {e.faqs.map((f) => <details key={f.id} className="border-b border-line py-3 last:border-0"><summary className="cursor-pointer font-semibold marker:text-lime">{f.question}</summary><p className="mt-2 text-muted">{f.answer}</p></details>)}
      </section>
    ),
    sponsors: e.sponsors.length > 0 && (
      <section key="sponsors" className="surface p-6 lg:col-span-5">
        <p className="eyebrow mb-3">Sponsorlar</p>
        <ul className="flex flex-wrap gap-2">{e.sponsors.map((s) => <li key={s.id} className="pixel-corners flex items-center gap-2 bg-bg-2 px-3 py-2">{s.logoFileId && <img src={`/api/files/${s.logoFileId}`} alt="" className="h-8 max-w-24 object-contain" />}{s.url ? <a href={s.url} rel="noopener noreferrer nofollow" target="_blank" className="hover:text-lime">{s.name}</a> : s.name} <span className="text-xs text-muted">· {s.category}</span></li>)}</ul>
      </section>
    ),
    games: games.length > 0 && (
      <section key="games" className="surface p-6 lg:col-span-12">
        <div className="mb-3 flex items-center justify-between"><p className="eyebrow">Oyunlar</p><Link href={`/oyunlar?etkinlik=${e.slug}`} className="font-pixel text-xs text-lime">Tümü ▸</Link></div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{games.map((g) => (
          <li key={g.slug}><Link href={`/oyun/${g.slug}`} className="pixel-corners block bg-bg-2 p-4 hover:text-lime"><p className="font-display text-lg font-bold">{g.title}</p><p className="text-xs text-muted">{g.team.name}{g.genre ? ` · ${g.genre}` : ""}</p></Link></li>
        ))}</ul>
      </section>
    ),
    gallery: (
      <section key="gallery" className="surface flex flex-wrap items-center justify-between gap-3 p-6 lg:col-span-12">
        <div><p className="eyebrow">Galeri</p><p className="text-muted">Kamptan ve Jam&apos;den kareler.</p></div>
        <div className="flex gap-2"><Link href={`/galeri?etkinlik=${e.slug}`} className="btn-ghost">Galeriyi aç</Link><Link href={`/galeri/duvar/${e.slug}`} className="btn-ghost">Canlı duvar ↗</Link></div>
      </section>
    ),
  };

  const tint = "radial-gradient(circle at 85% 0%, color-mix(in srgb, var(--event-secondary) 30%, transparent), transparent 55%), linear-gradient(135deg, color-mix(in srgb, var(--event-primary) 70%, #0a0714), #120c24)";
  // Kapak görselinin üstündeki koyu katman, her görselde başlığın okunmasını sağlar.
  const heroBg = e.theme?.coverFileId ? `linear-gradient(100deg, rgb(10 7 20 / 0.92), color-mix(in srgb, var(--event-primary) 45%, rgb(10 7 20 / 0.6))), url(/api/files/${e.theme.coverFileId}) center / cover` : tint;

  return (
    <main style={style} className="relative z-10 mx-auto w-full max-w-6xl space-y-8 px-4 py-8 lg:px-8">
      {e.theme?.bgFileId && <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 opacity-15" style={{ background: `url(/api/files/${e.theme.bgFileId}) center / cover` }} />}
      {e.isPreview && <p className="pixel-corners bg-lime/15 p-3 font-pixel text-sm text-lime">Ön izleme: tema sürümü {e.theme?.version} (yalnızca yöneticiler görür)</p>}
      {archived && <p className="pixel-corners bg-bg-2 p-3 font-pixel text-xs text-muted">Arşiv · bu sayfa etkinliğin kendi temasıyla kalıcı olarak korunur. Kişisel veri yayınlanmaz.</p>}
      {on("hero") && (
        <header className="dark-island relative overflow-hidden pixel-corners p-8 md:p-12" style={{ background: heroBg }}>
          <div className={`flex flex-col gap-2 ${HERO[layout.heroStyle] ?? ""}`}>
            {e.theme?.logoFileId && <img src={`/api/files/${e.theme.logoFileId}`} alt={`${e.name} logosu`} className="mb-3 h-20 max-w-60 object-contain" />}
            <p className="eyebrow">{e.year}{e.location && ` · ${e.location}`}</p>
            <h1 className="mt-2 max-w-3xl text-5xl font-bold uppercase leading-[0.9] tracking-tight md:text-7xl">{e.name}</h1>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {applyOpen && <Link href={`/etkinlik/${e.slug}/basvuru`} className="btn-primary glow-lime">Hemen başvur ▸</Link>}
              <Link href={`/oyunlar?etkinlik=${e.slug}`} className="btn-ghost">Bu etkinliğin oyunları</Link>
              {on("countdown") && next && <div className="font-pixel text-sm text-lavender"><Countdown to={next.startsAt.toISOString()} label={`${PHASE_TR[next.type]} başlıyor`} /></div>}
            </div>
          </div>
        </header>
      )}

      {archive && (
        <section className="grid gap-4 sm:grid-cols-4">
          {[["Başvuru", archive.stats.applications], ["Eğitim", archive.stats.trainings], ["Takım", archive.stats.teams], ["Oyun", archive.stats.games]].map(([l, v]) => (
            <div key={l} className="surface p-4"><p className="font-pixel text-[0.65rem] uppercase text-muted">{l}</p><p className="font-display text-3xl font-bold">{v}</p></div>
          ))}
          {archive.jamTheme && <p className="surface p-4 sm:col-span-4">Jam teması: <span className="font-semibold text-lime">{archive.jamTheme.theme}</span></p>}
        </section>
      )}

      {(results || archive) && (
        <section className="surface p-6">
          <p className="eyebrow mb-3">Kazananlar</p>
          <div className="grid gap-4 md:grid-cols-2">
            {(results?.awards ?? archive?.awardCategories ?? []).map((c) => (
              <div key={c.name}><p className="font-semibold">{c.name}</p>
                <ol className="mt-1 space-y-1">{c.awards.map((a) => <li key={a.rank}><span className="font-pixel text-lime">#{a.rank}</span> <Link href={`/oyun/${a.game.slug}`} className="hover:text-lime">{a.game.title}</Link></li>)}{!c.awards.length && <li className="text-muted">Açıklanmadı</li>}</ol></div>
            ))}
            {results?.publicFavorite && <div><p className="font-semibold">Halkın favorisi</p><p>{results.ranking.find((r) => r.gameId === results.publicFavorite!.gameId)?.title ?? "—"} <span className="text-muted">· {results.publicFavorite.votes} oy</span></p></div>}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {layout.sections.filter((k) => k !== "hero" && k !== "countdown").map((k) => blocks[k]).filter(Boolean)}
        {archive && archive.mediaPosts.length > 0 && (
          <section className="surface p-6 lg:col-span-12"><p className="eyebrow mb-3">Kareler</p>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{archive.mediaPosts.slice(0, 8).map((m) => <li key={m.fileId}><MediaView fileId={m.fileId} isVideo={m.isVideo} alt={m.caption ?? "Etkinlikten kare"} className="pixel-corners aspect-[4/3] w-full object-cover" /></li>)}</ul>
          </section>
        )}
        {archive && archive.teams.length > 0 && (
          <section className="surface p-6 lg:col-span-12"><p className="eyebrow mb-3">Takımlar</p>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{archive.teams.map((t) => <li key={t.name} className="pixel-corners bg-bg-2 p-3"><p className="font-semibold">{t.name}</p><p className="text-sm text-muted">{t.members.join(", ")}</p></li>)}</ul>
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
