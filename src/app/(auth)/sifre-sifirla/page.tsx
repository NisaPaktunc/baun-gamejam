import { Suspense } from "react";
import { AuthCard } from "@/components/form";
import { TokenPasswordForm } from "@/components/token-password-form";

export const metadata = { title: "Yeni şifre belirle" };

async function Body({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) return <p role="alert">Bağlantı geçersiz.</p>;
  return <TokenPasswordForm token={token} type="PASSWORD_RESET" />;
}

export default function Page({ searchParams }: PageProps<"/sifre-sifirla">) {
  return (
    <AuthCard title="Yeni şifre belirle">
      <Suspense><Body searchParams={searchParams as Promise<{ token?: string }>} /></Suspense>
    </AuthCard>
  );
}
