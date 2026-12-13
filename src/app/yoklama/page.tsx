import { Suspense } from "react";
import { requireUserPage } from "@/lib/auth/current";
import { CheckIn } from "./form";

export const metadata = { title: "Yoklama" };

async function View({ searchParams }: { searchParams: Promise<{ kod?: string }> }) {
  const [user, { kod }] = await Promise.all([requireUserPage(), searchParams]);
  return (
    <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <p className="eyebrow text-center">QR yoklama</p>
      <h1 className="text-center font-display text-3xl font-bold">Selam {user.fullName.split(" ")[0]}!</h1>
      {kod ? <CheckIn code={kod.slice(0, 100)} /> : <p className="text-center text-danger">Kod bulunamadı. QR kodu yeniden okut.</p>}
    </main>
  );
}

export default function Page(props: PageProps<"/yoklama">) {
  return <Suspense fallback={<p className="p-10 text-center font-pixel text-muted">Yükleniyor…</p>}><View searchParams={props.searchParams as Promise<{ kod?: string }>} /></Suspense>;
}
