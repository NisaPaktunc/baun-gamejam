import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { getEventPage } from "@/modules/event/event.service";
import { PageShell, Panel, SiteHeader } from "@/components/ui";

export const metadata = { title: "Başvurun alındı" };

const NEXT = [
  { t: "Değerlendirme", d: "Başvuru süresi bitince organizatörler başvuruları kriterlere göre puanlar." },
  { t: "Sonuç e-postası", d: "Sonuç üniversite e-postana gelir. Seçilmezsen yedek listeye alınabilirsin." },
  { t: "Seçildiysen giriş", d: "E-postadaki bağlantıyla şifreni belirler, panele girer ve katılımını onaylarsın. Giriş yalnızca seçilenlere açılır." },
];

async function View({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ kod?: string }> }) {
  const { slug } = await params;
  const { kod } = await searchParams;
  const e = await getEventPage(null, slug).catch((err) => { if (err instanceof AppError && err.code === "NOT_FOUND") notFound(); throw err; });
  return (
    <PageShell eyebrow={e.name} title="Başvurun alındı!">
      <p className="max-w-2xl text-lg text-muted">Teşekkürler, başvurun kaydedildi. Onay e-postası üniversite adresine gidecek; içindeki kişisel bağlantıyla başvurunu istediğin zaman görebilir, son tarihe kadar düzenleyebilirsin.</p>
      <ol className="grid gap-4 md:grid-cols-3">
        {NEXT.map((s, i) => (
          <li key={s.t}><Panel><p className="font-pixel text-2xl text-lime">{i + 1}</p><p className="mt-2 font-display text-xl font-bold">{s.t}</p><p className="mt-2 text-muted">{s.d}</p></Panel></li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        {kod && <Link href={`/basvuru-takip?kod=${encodeURIComponent(kod)}`} className="btn-primary glow-lime">Başvurumu gör ▸</Link>}
        <Link href={`/etkinlik/${e.slug}`} className="btn-ghost">Etkinliğe dön</Link>
        <Link href="/oyunlar" className="btn-ghost">Geçmiş oyunlara göz at</Link>
      </div>
    </PageShell>
  );
}

export default function Page(props: PageProps<"/etkinlik/[slug]/basvuru/alindi">) {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<p className="p-10 font-pixel text-muted">Yükleniyor…</p>}><View params={props.params} searchParams={props.searchParams as Promise<{ kod?: string }>} /></Suspense>
    </>
  );
}
