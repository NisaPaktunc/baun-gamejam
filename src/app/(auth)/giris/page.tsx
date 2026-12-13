import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/form";
import { LoginForm } from "./form";

export const metadata = { title: "Giriş" };

async function Notice({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  const { durum } = await searchParams;
  if (durum !== "sifre-guncellendi") return null;
  return <p role="status" className="pixel-corners mb-4 border-l-4 border-lime bg-lime/10 p-3 text-sm text-ink">Şifreniz güncellendi, giriş yapabilirsiniz.</p>;
}

export default function Page({ searchParams }: PageProps<"/giris">) {
  return (
    <AuthCard title="Katılımcı girişi" footer={<><Link href="/basvuru" className="underline">Henüz seçilmedin mi? Başvur</Link> · <Link href="/sifremi-unuttum" className="underline">Şifremi unuttum</Link></>}>
      <p className="mb-4 text-sm text-muted">Giriş, başvurusu kabul edilen katılımcılar ve etkinlik ekibi içindir. Seçildiysen e-postana gelen bağlantıyla şifreni belirle.</p>
      <Suspense><Notice searchParams={searchParams as Promise<{ durum?: string }>} /></Suspense>
      <LoginForm />
    </AuthCard>
  );
}
