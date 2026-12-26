"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { PixelIcon, type IconName } from "./pixel-icon";
import { ThemeToggle } from "./theme-toggle";

export type NavItem = { href: string; label: string; icon: IconName; badge?: number };
type Items = { primary: NavItem[]; more: NavItem[] };

/** Rol yoksa (ör. oturum yüklenirken) gösterilen temel menü. */
export const BASE_ITEMS: Items = { primary: [{ href: "/panel", label: "Ana sayfa", icon: "base" }], more: [] };

const isActive = (path: string, href: string) => (href === "/panel" ? path === href : path === href || path.startsWith(`${href}/`));
const itemCls = (active: boolean) => `pixel-corners flex w-full flex-col items-center gap-1 px-1 py-2 text-center text-xs transition ${active ? "bg-violet text-white" : "text-muted hover:bg-panel-2 hover:text-ink"}`;

/** Masaüstünde sol şerit, telefonda alt çubuk: en fazla 4 ana öğe ve "Diğer". Öğeler role göre sunucuda seçilir. */
export function GameNav({ logout, items }: { logout: () => Promise<void>; items: Items }) {
  return <NavView path={usePathname()} logout={logout} items={items} />;
}

/** Yol bilgisi olmadan da çizilebilen menü (Suspense yedeği için). */
export function NavView({ path, logout, items = BASE_ITEMS }: { path: string; logout: () => Promise<void>; items?: Items }) {
  const more = useRef<HTMLDetailsElement>(null);
  // Sayfa değişince, dışarı tıklayınca veya Escape ile kapanır.
  useEffect(() => { if (more.current) more.current.open = false; }, [path]);
  useEffect(() => {
    const close = (e: Event) => {
      const d = more.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent) { if (e.key === "Escape") { d.open = false; d.querySelector("summary")?.focus(); } }
      else if (!d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => { document.removeEventListener("keydown", close); document.removeEventListener("pointerdown", close); };
  }, []);

  return (
    <nav aria-label="Ana menü" className="fixed inset-x-0 bottom-0 z-30 flex gap-1 border-t border-line bg-bg/95 px-2 py-1.5 backdrop-blur md:inset-y-0 md:left-0 md:right-auto md:w-28 md:flex-col md:gap-2 md:border-r md:border-t-0 md:px-2 md:py-5">
      <Link href="/panel" className="mb-3 hidden text-center font-pixel text-sm leading-tight text-lime md:block">BAÜN<br />JAM</Link>
      {items.primary.map((it) => {
        const active = isActive(path, it.href);
        return (
          <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined} className={`${itemCls(active)} min-w-0 flex-1 md:flex-none`}>
            <span className="relative">
              <PixelIcon name={it.icon} size={22} />
              {!!it.badge && <span className="absolute -right-3.5 -top-1.5 min-w-4 rounded-full bg-danger px-1 text-center text-[0.65rem] font-bold leading-4 text-bg"><span aria-hidden>{it.badge > 9 ? "9+" : it.badge}</span><span className="sr-only">{it.badge} okunmamış</span></span>}
            </span>
            {it.label}
          </Link>
        );
      })}
      <details ref={more} className="relative min-w-0 flex-1 md:flex-none">
        <summary className={`${itemCls(items.more.some((i) => isActive(path, i.href)))} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
          <span aria-hidden className="text-xl leading-[22px]">☰</span>
          Diğer
        </summary>
        <div className="fixed inset-x-2 bottom-20 border border-line bg-panel p-2 shadow-2xl md:absolute md:inset-x-auto md:bottom-auto md:left-full md:top-0 md:ml-3 md:w-56">
          <ul>
            {items.more.map((it) => (
              <li key={it.href}>
                <Link href={it.href} aria-current={isActive(path, it.href) ? "page" : undefined} className={`flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-panel-2 ${isActive(path, it.href) ? "text-lime" : "text-ink"}`}>
                  <PixelIcon name={it.icon} size={18} className="text-lavender" />{it.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex items-center justify-between border-t border-line pt-1">
            <ThemeToggle />
            <form action={logout}>
              <button className="flex items-center gap-2 px-3 py-2.5 text-sm text-muted hover:text-danger"><PixelIcon name="exit" size={16} />Çıkış yap</button>
            </form>
          </div>
        </div>
      </details>
    </nav>
  );
}
