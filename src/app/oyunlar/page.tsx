/* eslint-disable @next/next/no-img-element -- dosyalar yetkili API üzerinden gelir; görsel optimizasyonu çerezleri taşımaz. */
import { Suspense } from "react";
import Link from "next/link";
import { listPublishedGames } from "@/modules/jam/game.service";
import { Badge, Empty, PageShell, SiteHeader } from "@/components/ui";
import { PixelIcon } from "@/components/pixel-icon";

export const metadata = { title: "Oyun galerisi" };

async function Gallery({ searchParams }: { searchParams: Promise<{ q?: string; etkinlik?: string }> }) {
  const sp = await searchParams;
  const games = await listPublishedGames({ q: sp.q || undefined, event: sp.etkinlik || undefined });
  return (
    <>
      <form className="flex max-w-xl gap-2" role="search">
        <input name="q" defaultValue={sp.q} placeholder="Oyun adı veya tür ara…" aria-label="Ara" className="pixel-corners flex-1 bg-bg-2 px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-lime" />
        <button className="btn-primary py-2">Ara</button>
      </form>
      {!games.length ? <Empty>Henüz yayınlanmış oyun yok.</Empty> : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((g) => (
            <li key={g.slug}>
              <Link href={`/oyun/${g.slug}`} className="group surface block overflow-hidden transition hover:-translate-y-1">
                <div className="relative aspect-video bg-gradient-to-br from-violet/50 to-bg-2">
                  {g.coverFileId
                    ? <img src={`/api/files/${g.coverFileId}`} alt="" className="h-full w-full object-cover [image-rendering:auto]" loading="lazy" />
                    : <div className="flex h-full items-center justify-center"><PixelIcon name="star" size={48} className="text-lime/40" /></div>}
                  {g.finalVersion?.isHtml5 && <span className="absolute right-2 top-2"><Badge tone="lime">Tarayıcıda oyna</Badge></span>}
                </div>
                <div className="p-4">
                  <p className="font-pixel text-[0.65rem] text-muted">{g.event.name} · {g.genre} · {g.engine}</p>
                  <h2 className="font-display text-xl font-bold group-hover:text-lime">{g.title}</h2>
                  <p className="text-sm text-muted">{g.team.name}</p>
                  {g.awards.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{g.awards.map((a) => <Badge key={a.category.name} tone="violet">★ {a.category.name} #{a.rank}</Badge>)}</div>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function Page(props: PageProps<"/oyunlar">) {
  return (
    <>
      <SiteHeader />
      <PageShell wide eyebrow="Oyun galerisi" title="Jam'de doğan oyunlar">
        <Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}>
          <Gallery searchParams={props.searchParams as Promise<{ q?: string; etkinlik?: string }>} />
        </Suspense>
      </PageShell>
    </>
  );
}
