"use client";
import Link from "next/link";

/** Beklenmeyen hata: ayrıntı gösterilmez, kullanıcı tekrar deneyebilir. */
export default function AppErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="relative z-10 mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-pixel text-6xl text-lime">!</p>
      <h1 className="font-display text-3xl font-bold">Bir şeyler ters gitti</h1>
      <p className="text-muted">Geçici bir sorun oluştu. Yazdıkların kaydedilmemiş olabilir.</p>
      <div className="flex gap-2"><button onClick={reset} className="btn-ghost">Tekrar dene</button><Link href="/" className="btn-primary">Ana sayfa</Link></div>
    </main>
  );
}
