import Link from "next/link";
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
          <Link href="/etkinlikler" className="btn-primary glow-lime">Etkinlikleri keşfet ▸</Link>
          <Link href="/giris" className="btn-ghost">Giriş yap</Link>
          <Link href="/kayit" className="btn-ghost">Kayıt ol</Link>
        </div>
      </div>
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
