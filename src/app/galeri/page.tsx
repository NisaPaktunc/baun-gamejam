import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { trDate } from "@/lib/form";
import { listPublicEvents } from "@/modules/event/event.service";
import { mediaComposeContext, mediaFeed } from "@/modules/media/media.service";
import { MiniForm } from "@/components/mini-form";
import { MediaCard } from "@/components/media-card";
import { Empty, PageShell, Panel, SiteHeader, inputCls } from "@/components/ui";
import { postAction } from "./actions";

export const metadata = { title: "Galeri" };
type SP = { etkinlik?: string; album?: string; baslangic?: string; bitis?: string; sonraki?: string };

async function Feed({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const p = await getPrincipal();
  const [events, compose] = await Promise.all([listPublicEvents(), mediaComposeContext(p)]);
  const ev = events.find((e) => e.slug === sp.etkinlik);
  const feed = await mediaFeed(p, { eventId: ev?.id, albumId: sp.album || undefined, from: trDate(sp.baslangic), to: trDate(sp.bitis), cursor: sp.sonraki || undefined, take: 12 });
  const albums = compose.find((c) => c.id === ev?.id)?.albums ?? [];
  const q = (extra: Record<string, string>) => `/galeri?${new URLSearchParams({ ...(sp.etkinlik && { etkinlik: sp.etkinlik }), ...(sp.album && { album: sp.album }), ...extra })}`;
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <aside className="space-y-6 lg:col-span-4">
        <Panel title="Filtre">
          <form className="space-y-3" action="/galeri">
            <select name="etkinlik" defaultValue={sp.etkinlik ?? ""} className={inputCls} aria-label="Etkinlik"><option value="">Tüm etkinlikler</option>{events.map((e) => <option key={e.id} value={e.slug}>{e.name}</option>)}</select>
            {albums.length > 0 && <select name="album" defaultValue={sp.album ?? ""} className={inputCls} aria-label="Albüm"><option value="">Tüm albümler</option>{albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select>}
            <div className="grid grid-cols-2 gap-2">
              <label><span className="eyebrow">Başlangıç</span><input type="date" name="baslangic" defaultValue={sp.baslangic} className={inputCls} /></label>
              <label><span className="eyebrow">Bitiş</span><input type="date" name="bitis" defaultValue={sp.bitis} className={inputCls} /></label>
            </div>
            <button className="btn-primary w-full justify-center py-2">Uygula</button>
          </form>
          {ev && <Link href={`/galeri/duvar/${ev.slug}`} className="btn-ghost mt-3 w-full justify-center">Canlı duvarı aç ↗</Link>}
        </Panel>
        {compose.length > 0 ? (
          <Panel title="Fotoğraf veya video paylaş">
            <MiniForm action={postAction} submit="Paylaş" className="space-y-3">
              <select name="eventId" className={inputCls} aria-label="Etkinlik">{compose.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <input type="file" name="image" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" required className={inputCls} aria-label="Görsel veya video" />
              <input name="caption" maxLength={1000} placeholder="Açıklama" className={inputCls} aria-label="Açıklama" />
              <select name="visibility" className={inputCls} aria-label="Görünürlük"><option value="EVENT">Yalnızca etkinlik üyeleri</option><option value="PUBLIC">Herkese açık</option></select>
              {compose[0].albums.length > 0 && <select name="albumId" className={inputCls} aria-label="Albüm"><option value="">Albüm yok</option>{compose.flatMap((c) => c.albums.map((a) => <option key={a.id} value={a.id}>{c.name} · {a.title}</option>))}</select>}
              {compose[0].teams.length > 0 && <fieldset><legend className="eyebrow mb-1">Takım etiketi</legend><div className="flex flex-wrap gap-2 text-sm">{compose[0].teams.map((t) => <label key={t.id} className="flex items-center gap-1"><input type="checkbox" name="tagTeamIds" value={t.id} className="accent-lime" />{t.name}</label>)}</div></fieldset>}
              <p className="text-xs text-muted">Fotoğraf (PNG, JPEG, WebP) veya kısa video (MP4, WebM), en fazla {Math.min(50, Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB))} MB. Fotoğraflardan konum bilgisi silinir; 3 şikâyet alan içerik otomatik gizlenir.</p>
            </MiniForm>
          </Panel>
        ) : <Panel title="Paylaşım"><p className="text-sm text-muted">Paylaşım yapmak için bir etkinliğin katılımcısı olarak <Link href="/giris" className="text-lime">giriş yap</Link>.</p></Panel>}
      </aside>
      <section className="lg:col-span-8">
        {!feed.items.length ? <Empty>Bu filtrede paylaşım yok.</Empty> : (
          <div className="grid gap-4 sm:grid-cols-2">{feed.items.map((m) => <MediaCard key={m.id} m={m} signedIn={!!p} />)}</div>
        )}
        {feed.nextCursor && <div className="mt-4 text-center"><Link href={q({ sonraki: feed.nextCursor })} className="btn-ghost">Daha fazla ▸</Link></div>}
      </section>
    </div>
  );
}

export default function Page(props: PageProps<"/galeri">) {
  return (
    <>
      <SiteHeader />
      <PageShell wide eyebrow="Anı defteri" title="Galeri">
        <Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Feed searchParams={props.searchParams as Promise<SP>} /></Suspense>
      </PageShell>
    </>
  );
}
