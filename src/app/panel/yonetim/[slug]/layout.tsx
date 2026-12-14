import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { eventForManage } from "@/modules/event/event.service";

const TABS = [["", "Genel"], ["ayarlar", "Ayarlar & tema"], ["basvurular", "Başvurular"], ["takimlar", "Takımlar"], ["egitim-juri", "Eğitim & jüri"], ["hakedis", "Hakediş"], ["jam", "Jam"], ["sonuclar", "Sonuçlar & belgeler"], ["medya", "Medya"], ["butce", "Bütçe & lojistik"], ["duyurular", "Duyurular"], ["denetim", "Denetim"]] as const;

async function Header({ params }: { params: Promise<{ slug: string }> }) {
  await requireUserPage();
  const { slug } = await params;
  const e = await eventForManage(await getPrincipal(), slug).catch((err) => { if (err instanceof AppError && err.code === "NOT_FOUND") notFound(); throw err; });
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-8 lg:px-8">
      <Link href="/panel/yonetim" className="font-pixel text-xs text-muted hover:text-lime">← Etkinlikler</Link>
      <p className="eyebrow mt-3">Kontrol odası · {e.year}</p>
      <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">{e.name}</h1>
      <nav aria-label="Yönetim sekmeleri" className="mt-5 flex flex-wrap gap-1.5">
        {TABS.map(([path, label]) => (
          <Link key={path} href={`/panel/yonetim/${slug}${path ? `/${path}` : ""}`} className="pixel-corners bg-panel px-3 py-2 font-pixel text-xs uppercase tracking-wider text-muted hover:bg-violet hover:text-ink">{label}</Link>
        ))}
      </nav>
    </div>
  );
}

export default function Layout({ children, params }: LayoutProps<"/panel/yonetim/[slug]">) {
  return (
    <>
      <Suspense fallback={<div className="h-40" />}><Header params={params} /></Suspense>
      {children}
    </>
  );
}
