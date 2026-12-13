"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PixelIcon, type IconName } from "./pixel-icon";

const ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/panel", label: "Üs", icon: "base" },
  { href: "/panel/karakter", label: "Karakter", icon: "hero" },
  { href: "/etkinlikler", label: "Etkinlikler", icon: "map" },
];

/** Oyun menüsü gibi gezinme: masaüstünde sol şerit, mobilde alt çubuk. */
export function GameNav({ logout }: { logout: () => Promise<void> }) {
  const path = usePathname();
  return (
    <nav aria-label="Ana menü" className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-bg/90 px-2 py-2 backdrop-blur md:inset-y-0 md:left-0 md:right-auto md:w-24 md:flex-col md:justify-start md:gap-2 md:border-r md:border-t-0 md:px-3 md:py-6">
      <Link href="/panel" className="mb-6 hidden text-center font-pixel text-xs leading-tight text-lime md:block">BAÜN<br />JAM</Link>
      {ITEMS.map((it) => {
        const active = path === it.href;
        return (
          <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
            className={`group pixel-corners flex flex-col items-center gap-1 px-3 py-2 font-pixel text-[0.68rem] uppercase tracking-wider transition ${active ? "bg-violet text-ink" : "text-muted hover:bg-panel-2 hover:text-ink"}`}>
            <PixelIcon name={it.icon} size={20} className={active ? "text-lime" : "group-hover:text-lime"} />
            {it.label}
          </Link>
        );
      })}
      <form action={logout} className="md:mt-auto">
        <button className="pixel-corners flex w-full flex-col items-center gap-1 px-3 py-2 font-pixel text-[0.68rem] uppercase tracking-wider text-muted transition hover:bg-panel-2 hover:text-danger">
          <PixelIcon name="exit" size={20} />Çıkış
        </button>
      </form>
    </nav>
  );
}
