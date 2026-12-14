import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPrincipal } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { getEventPage } from "@/modules/event/event.service";
import { liveWall } from "@/modules/media/media.service";
import { AutoRefresh } from "@/components/auto-refresh";

export const metadata = { title: "Canlı duvar" };

/** Büyük ekran için canlı paylaşım duvarı: yalnızca herkese açık ve görünür içerik, 15 sn'de bir yenilenir. */
async function Wall({ params }: { params: Promise<{ slug: string }> }) {
  const e = await getEventPage(await getPrincipal(), (await params).slug).catch((err) => { if (err instanceof AppError) notFound(); throw err; });
  const posts = await liveWall(e.id);
  return (
    <main className="relative z-10 min-h-dvh p-6">
      <AutoRefresh seconds={15} />
      <header className="mb-6 flex items-end justify-between">
        <div><p className="eyebrow">Canlı duvar</p><h1 className="font-display text-5xl font-bold">{e.name}</h1></div>
        <p className="animate-blink font-pixel text-sm text-lime">● CANLI</p>
      </header>
      {!posts.length ? <p className="font-pixel text-muted">Henüz herkese açık paylaşım yok. #BAÜNJam</p> : (
        <div className="columns-2 gap-4 md:columns-3 xl:columns-4">
          {posts.map((x) => (
            <figure key={x.id} className="mb-4 break-inside-avoid pixel-corners bg-panel">
              {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü dosya uç noktası */}
              <img src={`/api/files/${x.fileId}`} alt={x.caption ?? "Paylaşım"} className="w-full" />
              {x.caption && <figcaption className="p-3 text-lg">{x.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
    </main>
  );
}

export default function Page(props: PageProps<"/galeri/duvar/[slug]">) {
  return <Suspense fallback={<p className="p-10 font-pixel text-muted">Yükleniyor…</p>}><Wall params={props.params} /></Suspense>;
}
