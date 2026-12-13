"use client";
import { useEffect, useState } from "react";

/** Jam geri sayımı: büyük piksel sayaç blokları. Saat istemcide işler, hidrasyon uyumsuzluğu olmaz. */
export function JamClock({ to }: { to: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => (clearTimeout(first), clearInterval(t));
  }, []);
  const ms = now === null ? 0 : Math.max(0, new Date(to).getTime() - now);
  const parts = [
    [Math.floor(ms / 86400000), "GÜN"], [Math.floor(ms / 3600000) % 24, "SAAT"],
    [Math.floor(ms / 60000) % 60, "DK"], [Math.floor(ms / 1000) % 60, "SN"],
  ] as const;
  return (
    <div className="grid grid-cols-4 gap-2" aria-live="off">
      {parts.map(([v, l]) => (
        <div key={l} className="pixel-corners bg-bg/70 px-2 py-3 text-center">
          <div className="font-pixel text-3xl tabular-nums text-ink md:text-4xl">{now === null ? "--" : String(v).padStart(2, "0")}</div>
          <div className="mt-1 font-pixel text-[0.6rem] tracking-widest text-lime">{l}</div>
        </div>
      ))}
    </div>
  );
}
