"use client";
import type { ReactNode } from "react";

/** Açılır form bölümü. Kapalı bölümde hatalı alan varsa kendiliğinden açılır; yoksa tarayıcı uyarıyı gösteremez. */
export function Fold({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} onInvalidCapture={(e) => { e.currentTarget.open = true; }} className="pixel-corners bg-bg-2/60 p-4">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}
