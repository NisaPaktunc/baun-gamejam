"use client";
import { useSyncExternalStore } from "react";

const subscribe = (cb: () => void) => { window.addEventListener("themechange", cb); return () => window.removeEventListener("themechange", cb); };
const isLight = () => document.documentElement.dataset.theme === "light";

/** Açık/koyu tema anahtarı: tercih tarayıcıda saklanır (kişisel veri değil), sayfa açılmadan uygulanır. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const light = useSyncExternalStore(subscribe, isLight, () => false);
  const toggle = () => {
    const next = !light;
    document.documentElement.dataset.theme = next ? "light" : "dark";
    try { localStorage.setItem("theme", next ? "light" : "dark"); } catch { /* gizli mod */ }
    window.dispatchEvent(new Event("themechange"));
  };
  return (
    <button type="button" onClick={toggle} aria-pressed={light} aria-label={light ? "Koyu temaya geç" : "Açık temaya geç"} title={light ? "Koyu tema" : "Açık tema"}
      className={`pixel-corners px-3 py-2 font-pixel text-[0.62rem] uppercase tracking-wider text-muted transition hover:bg-panel-2 hover:text-ink ${className}`}>
      {light ? "☾ Koyu" : "☀ Açık"}
    </button>
  );
}

/** İlk boyamadan önce çalışan küçük betik: tema yanıp sönmesini önler. */
export const themeBootScript = `try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=t}catch(e){}`;
