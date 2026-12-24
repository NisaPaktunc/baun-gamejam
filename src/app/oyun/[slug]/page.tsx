/* eslint-disable @next/next/no-img-element -- dosyalar yetkili API üzerinden gelir; görsel optimizasyonu çerezleri taşımaz. */
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrincipal } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { getGamePage } from "@/modules/jam/game.service";
import { Badge, PageShell, Panel, SiteHeader } from "@/components/ui";
import { VoteButton } from "./vote";

async function Game({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPrincipal();
  const g = await getGamePage(p, slug).catch((e) => { if (e instanceof AppError && e.code === "NOT_FOUND") notFound(); throw e; });
  return (
    <PageShell wide eyebrow={`${g.event.name} · ${g.team.name}`} title={g.title}
      actions={<><Badge tone="violet">{g.genre}</Badge><Badge>{g.engine}</Badge>{!g.isPublished && <Badge tone="danger">Yayında değil</Badge>}</>}>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {g.playUrl ? (
            <div className="pixel-corners overflow-hidden bg-black">
              {/* Oyun ayrı, imzalı ve sandbox'lı adresten gelir; site çerezlerine erişemez. */}
              <iframe src={g.playUrl} title={`${g.title} oyna`} sandbox="allow-scripts allow-pointer-lock" allow="fullscreen; gamepad" className="aspect-video w-full" />
            </div>
          ) : g.coverFileId ? <img src={`/api/files/${g.coverFileId}`} alt={`${g.title} kapak görseli`} className="pixel-corners aspect-video w-full object-cover" /> : null}
          {g.screenshots.length > 0 && (
            <ul className="grid grid-cols-3 gap-2">{g.screenshots.map((s) => <li key={s.fileId}><img src={`/api/files/${s.fileId}`} alt="Ekran görüntüsü" className="pixel-corners aspect-video w-full object-cover" loading="lazy" /></li>)}</ul>
          )}
          <Panel title="Hakkında"><p className="whitespace-pre-line">{g.description}</p></Panel>
          {g.playInstructions && <Panel title="Nasıl oynanır"><p className="whitespace-pre-line">{g.playInstructions}</p></Panel>}
        </div>
        <aside className="space-y-4 lg:col-span-4">
          {g.isPublished && (p ? <VoteButton gameId={g.id} /> : <Link href="/giris" className="btn-ghost">Oy vermek için giriş yap</Link>)}
          <Panel title="Bağlantılar">
            <ul className="space-y-2 text-sm">
              {g.repoUrl && <li><a className="text-lime hover:underline" href={g.repoUrl} target="_blank" rel="noopener noreferrer nofollow">GitHub deposu ↗</a></li>}
              {g.videoUrl && <li><a className="text-lime hover:underline" href={g.videoUrl} target="_blank" rel="noopener noreferrer nofollow">Tanıtım videosu ↗</a></li>}
              {g.downloadUrl && <li><a className="text-lime hover:underline" href={g.downloadUrl} target="_blank" rel="noopener noreferrer nofollow">İndir ↗</a></li>}
              {g.buildFileId && !g.playUrl && <li><a className="text-lime hover:underline" href={`/api/files/${g.buildFileId}`}>Oyun paketini indir (.zip)</a></li>}
              {g.technologies && <li className="text-muted">Teknolojiler: {g.technologies}</li>}
            </ul>
          </Panel>
          {g.credits.length > 0 && (
            <Panel title="Emeği geçenler"><ul className="space-y-1 text-sm">{g.credits.map((c, i) => <li key={i}><span className="text-ink">{c.name}</span> <span className="text-muted">· {c.role}</span></li>)}</ul></Panel>
          )}
        </aside>
      </div>
    </PageShell>
  );
}

export default function Page(props: PageProps<"/oyun/[slug]">) {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<p className="p-10 font-pixel text-muted">Yükleniyor…</p>}><Game params={props.params} /></Suspense>
    </>
  );
}
