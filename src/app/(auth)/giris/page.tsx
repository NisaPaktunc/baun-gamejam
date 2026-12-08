import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/form";
import { LoginForm } from "./form";

export const metadata = { title: "Giriş" };

async function Notice({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  const { durum } = await searchParams;
  if (durum !== "sifre-guncellendi") return null;
  return <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">Şifreniz güncellendi, giriş yapabilirsiniz.</p>;
}

export default function Page({ searchParams }: PageProps<"/giris">) {
  return (
    <AuthCard title="Giriş yap" footer={<><Link href="/kayit" className="underline">Hesap oluştur</Link> · <Link href="/sifremi-unuttum" className="underline">Şifremi unuttum</Link></>}>
      <Suspense><Notice searchParams={searchParams as Promise<{ durum?: string }>} /></Suspense>
      <LoginForm />
    </AuthCard>
  );
}
