"use client";
import { useEffect, useState, useTransition } from "react";
import { qrAction } from "../actions";

/** Süreli QR: süre dolunca otomatik yenilenir; ekrana yansıtılmak üzere büyük gösterilir. */
export function QrPanel({ sessionId }: { sessionId: string }) {
  const [qr, setQr] = useState<{ dataUrl?: string; url?: string; expiresAt?: string; error?: string } | null>(null);
  const [left, setLeft] = useState(0);
  const [auto, setAuto] = useState(false);
  const [pending, start] = useTransition();
  const gen = () => start(async () => setQr(await qrAction(sessionId)));

  useEffect(() => {
    if (!qr?.expiresAt) return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((new Date(qr.expiresAt!).getTime() - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && auto) { clearInterval(t); gen(); }
    }, 500);
    return () => clearInterval(t);
  }, [qr, auto]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col items-center gap-4">
      {qr?.dataUrl && left > 0 ? (
        // eslint-disable-next-line @next/next/no-img-element -- veri URL'si, optimizasyon gerekmez
        <img src={qr.dataUrl} alt="Yoklama QR kodu" className="pixel-corners w-full max-w-xs bg-ink p-2" />
      ) : <div className="pixel-corners flex aspect-square w-full max-w-xs items-center justify-center bg-bg-2 font-pixel text-sm text-muted">QR kapalı</div>}
      {qr?.error && <p role="alert" className="text-sm text-danger">{qr.error}</p>}
      {left > 0 && <p className="font-pixel text-2xl text-lime" aria-live="polite">{left} sn</p>}
      {qr?.url && left > 0 && (
        <details className="w-full max-w-xs text-xs text-muted">
          <summary className="cursor-pointer">Kamerasız test: bağlantıyı kopyala</summary>
          <input readOnly value={qr.url} onFocus={(e) => e.currentTarget.select()} className="mt-1 w-full bg-bg-2 p-2 font-mono text-[0.65rem]" aria-label="Yoklama bağlantısı" />
        </details>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={gen} disabled={pending} className="btn-primary">{qr ? "Yeni kod" : "QR yoklamayı başlat"}</button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="accent-lime" /> Süre bitince yenile</label>
      </div>
    </div>
  );
}
