"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Canlı duvar gibi ekranlar için: sayfayı belirli aralıkla sunucudan tazeler. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => router.refresh(), seconds * 1000); return () => clearInterval(t); }, [router, seconds]);
  return null;
}
