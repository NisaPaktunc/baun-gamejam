import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { listOpenApplicationEvents } from "@/modules/event/event.service";
import { fmtDate } from "@/components/ui";
import { BASES } from "@/modules/avatar/avatar.catalog";
import { PixelAvatar } from "@/components/pixel-avatar";

export default function Home() {
  const cast = Object.values(BASES);
  return (
    <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-12 px-6 py-16">
      <div className="space-y-6">
        <p className="eyebrow">Balıkesir Üniversitesi · Oyun Geliştirme Kampı</p>
        <h1 className="max-w-4xl font-display text-5xl font-bold uppercase leading-[0.9] tracking-tight md:text-8xl">
          Kendi oyununu <span className="text-lime">yarat.</span><br />Takımını kur.
        </h1>
        <p className="max-w-xl text-lg text-muted">Başvurudan eğitime, Game Jam&apos;den sertifikaya kadar tüm yolculuğun tek bir oyun evreninde.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/basvuru" className="btn-primary glow-lime">Hemen başvur ▸</Link>
          <Link href="/etkinlikler" className="btn-ghost">Etkinlikleri keşfet</Link>
          <Link href="/oyunlar" className="btn-ghost">Oyunlar</Link>
          <Link href="/giris" className="btn-ghost">Katılımcı girişi</Link>
        </div>
      </div>
      <Suspense fallback={null}><OpenCall /></Suspense>
      <div aria-hidden className="relative flex items-end justify-center gap-2 overflow-hidden md:justify-start md:gap-6">
        <div className="absolute bottom-0 h-6 w-full rounded-[50%] bg-violet/30 blur-xl" />
        {cast.map((b, i) => (
          <div key={b.name} className="relative flex flex-col items-center">
            <PixelAvatar config={b.preset} className={`h-32 w-20 animate-float md:h-56 md:w-36 ${i % 2 ? "[animation-delay:.8s]" : ""}`} />
            <span className="mt-2 hidden font-pixel text-xs text-muted md:block">{b.name}</span>
          </div>
        ))}
      </div>
    </main>
  );
}

/** Başvurusu açık etkinlik vitrini: ziyaretçi tek tıkla forma gider. */
async function OpenCall() {
  await connection();
  const events = await listOpenApplicationEvents();
  if (events.length === 0) return null;
  return (
    <section aria-label="Başvurusu açık etkinlikler" className="grid gap-4 md:grid-cols-2">
      {events.slice(0, 2).map((e) => {
        const color = e.themes[0]?.primaryColor ?? "#7c3aed";
        const end = e.phases[0]?.endsAt;
        return (
          <article key={e.id} className="surface relative overflow-hidden p-6">
            <div aria-hidden className="absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-40 blur-2xl" style={{ background: color }} />
            <p className="font-pixel text-xs text-lime">BAŞVURULAR AÇIK</p>
            <h2 className="relative mt-2 font-display text-3xl font-bold">{e.name}</h2>
            {e.location && <p className="relative mt-1 text-sm text-muted">{e.location}</p>}
            {end && <p className="relative mt-3 text-sm">Son başvuru: <span className="text-lime">{fmtDate.format(end)}</span></p>}
            <div className="relative mt-5 flex flex-wrap gap-3">
              <Link href={`/etkinlik/${e.slug}/basvuru`} className="btn-primary">Başvur ▸</Link>
              <Link href={`/etkinlik/${e.slug}`} className="btn-ghost">Ayrıntılar</Link>
            </div>
          </article>
        );
      })}
    </section>
  );
}
