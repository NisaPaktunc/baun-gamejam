import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { mediaFeed } from "@/modules/media/media.service";
import { MiniForm } from "@/components/mini-form";
import { MediaCard } from "@/components/media-card";
import { Empty, Panel, inputCls } from "@/components/ui";
import { albumAction } from "@/app/galeri/actions";

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const feed = await mediaFeed(p, { eventId: e.id, take: 50 });
  const flagged = feed.items.filter((m) => m.openReports > 0 || m.status === "HIDDEN");
  const rest = feed.items.filter((m) => !flagged.includes(m));
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Albüm oluştur">
          <MiniForm action={albumAction} submit="Albüm ekle" className="flex gap-2"><input type="hidden" name="eventId" value={e.id} /><input name="title" required minLength={2} placeholder="ör. Jam 1. gün" className={inputCls} aria-label="Albüm adı" /></MiniForm>
        </Panel>
        <Panel title="Kısa yollar">
          <div className="flex flex-wrap gap-2"><Link href={`/galeri?etkinlik=${e.slug}`} className="btn-ghost">Galeriyi aç</Link><Link href={`/galeri/duvar/${e.slug}`} className="btn-ghost">Canlı duvar ↗</Link></div>
          <p className="mt-2 text-sm text-muted">3 şikâyet alan içerik otomatik gizlenir; karar ve not denetim kaydına yazılır.</p>
        </Panel>
      </div>
      <Panel title={`Moderasyon kuyruğu · ${flagged.length}`}>
        {!flagged.length ? <Empty>Şikâyet edilen ya da gizlenen içerik yok.</Empty> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{flagged.map((m) => <MediaCard key={m.id} m={m} signedIn moderator />)}</div>}
      </Panel>
      <Panel title={`Tüm paylaşımlar · ${rest.length}`}>
        {!rest.length ? <Empty>Paylaşım yok.</Empty> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rest.map((m) => <MediaCard key={m.id} m={m} signedIn moderator />)}</div>}
      </Panel>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/medya">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content params={props.params} /></Suspense></main>;
}
