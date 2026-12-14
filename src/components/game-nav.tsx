"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PixelIcon, type IconName } from "./pixel-icon";
import { ThemeToggle } from "./theme-toggle";

export type NavItem = { href: string; label: string; icon: IconName };

/** Rol yoksa (ör. oturum yüklenirken) gösterilen temel menü. */
export const BASE_ITEMS: NavItem[] = [
  { href: "/panel", label: "Üs", icon: "base" },
  { href: "/oyunlar", label: "Oyunlar", icon: "bolt" },
  { href: "/etkinlikler", label: "Etkinlik", icon: "map" },
];

/** Oyun menüsü gibi gezinme: masaüstünde sol şerit, mobilde alt çubuk. Öğeler kullanıcının rollerine göre sunucuda seçilir. */
export function GameNav({ logout, items }: { logout: () => Promise<void>; items: NavItem[] }) {
  return <NavView path={usePathname()} logout={logout} items={items} />;
}

/** Yol bilgisi olmadan da çizilebilen menü (Suspense yedeği için). */
export function NavView({ path, logout, items = BASE_ITEMS }: { path: string; logout: () => Promise<void>; items?: NavItem[] }) {
  return (
    <nav aria-label="Ana menü" className="fixed inset-x-0 bottom-0 z-30 flex justify-between gap-1 overflow-x-auto border-t border-line bg-bg/90 px-2 py-2 backdrop-blur md:inset-y-0 md:left-0 md:right-auto md:w-24 md:flex-col md:justify-start md:gap-1.5 md:overflow-y-auto md:border-r md:border-t-0 md:px-3 md:py-5">
      <Link href="/panel" className="mb-4 hidden text-center font-pixel text-xs leading-tight text-lime md:block">BAÜN<br />JAM</Link>
      {items.map((it) => {
        const active = it.href === "/panel" ? path === "/panel" : path === it.href || path.startsWith(`${it.href}/`);
        return (
          <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
            className={`group pixel-corners flex shrink-0 flex-col items-center gap-1 px-2 py-2 text-center font-pixel text-[0.62rem] uppercase tracking-wider transition ${active ? "bg-violet text-ink" : "text-muted hover:bg-panel-2 hover:text-ink"}`}>
            <PixelIcon name={it.icon} size={20} className={active ? "text-lime" : "group-hover:text-lime"} />
            {it.label}
          </Link>
        );
      })}
      <ThemeToggle className="shrink-0 md:mt-auto" />
      <form action={logout}>
        <button className="pixel-corners flex w-full flex-col items-center gap-1 px-3 py-2 font-pixel text-[0.62rem] uppercase tracking-wider text-muted transition hover:bg-panel-2 hover:text-danger">
          <PixelIcon name="exit" size={20} />Çıkış
        </button>
      </form>
    </nav>
  );
}
