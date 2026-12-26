"use client";
import Link from "next/link";

/** Panel hata sınırı: ayrıntı sızdırmaz (yetkisiz erişim dahil). */
export default function PanelError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="relative z-10 mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-pixel text-5xl text-lime">!</p>
      <h1 className="font-display text-3xl font-bold">Bu alana erişilemiyor</h1>
      <p className="text-muted">Yetkin olmayabilir ya da geçici bir sorun oluştu.</p>
      <div className="flex gap-2"><button onClick={reset} className="btn-ghost">Tekrar dene</button><Link href="/panel" className="btn-primary">Ana sayfaya dön</Link></div>
    </main>
  );
}
