import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { getEventPage } from "@/modules/event/event.service";
import { PageShell, Panel, SiteHeader } from "@/components/ui";

export const metadata = { title: "Başvurun alındı" };

const NEXT = [
  { t: "E-postanı doğrula", d: "Üniversite e-postana bir doğrulama bağlantısı gönderdik. Bağlantıya tıklayınca hesabın açılır." },
  { t: "Giriş yap", d: "Başvuruda belirlediğin e-posta ve şifreyle giriş yap. Son tarihe kadar başvurunu düzenleyebilirsin." },
  { t: "Sonucu bekle", d: "Başvurular değerlendirildikten sonra sonuç panelinde ve e-postanda olacak. Kabul edilirsen katılımını onaylaman istenir." },
];

async function View({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const e = await getEventPage(null, slug).catch((err) => { if (err instanceof AppError && err.code === "NOT_FOUND") notFound(); throw err; });
  return (
    <PageShell eyebrow={e.name} title="Başvurun alındı!">
      <p className="max-w-2xl text-lg text-muted">Teşekkürler, başvurun kaydedildi. Bundan sonrası üç adım:</p>
      <ol className="grid gap-4 md:grid-cols-3">
        {NEXT.map((s, i) => (
          <li key={s.t}><Panel><p className="font-pixel text-2xl text-lime">{i + 1}</p><p className="mt-2 font-display text-xl font-bold">{s.t}</p><p className="mt-2 text-muted">{s.d}</p></Panel></li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <Link href="/giris" className="btn-primary glow-lime">Giriş yap ▸</Link>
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
      <Suspense fallback={<p className="p-10 font-pixel text-muted">Yükleniyor…</p>}><View params={props.params} /></Suspense>
    </>
  );
}
