import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/form";
import { verifyEmail } from "@/modules/auth/auth.service";

export const metadata = { title: "E-posta doğrulama" };

async function Body({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const ok = await verifyEmail({ token }).then(() => true, () => false);
  return ok ? (
    <p role="status">E-posta adresiniz doğrulandı. <Link href="/giris" className="underline">Giriş yapın</Link>.</p>
  ) : (
    <p role="alert">Bağlantı geçersiz veya süresi dolmuş.</p>
  );
}

export default function Page({ searchParams }: PageProps<"/e-posta-dogrula">) {
  return (
    <AuthCard title="E-posta doğrulama">
      <Suspense fallback={<p>Doğrulanıyor…</p>}><Body searchParams={searchParams as Promise<{ token?: string }>} /></Suspense>
    </AuthCard>
  );
}
