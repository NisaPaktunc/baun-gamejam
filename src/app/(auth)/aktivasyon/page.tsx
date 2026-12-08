import { Suspense } from "react";
import { AuthCard } from "@/components/form";
import { TokenPasswordForm } from "@/components/token-password-form";

export const metadata = { title: "Hesabını etkinleştir" };

async function Body({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) return <p role="alert">Bağlantı geçersiz.</p>;
  return <TokenPasswordForm token={token} type="ACTIVATION" />;
}

export default function Page({ searchParams }: PageProps<"/aktivasyon">) {
  return (
    <AuthCard title="Hesabını etkinleştir">
      <Suspense><Body searchParams={searchParams as Promise<{ token?: string }>} /></Suspense>
    </AuthCard>
  );
}
