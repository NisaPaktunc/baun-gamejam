import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, requireUserPage } from "@/lib/auth/current";
import { CheckIn } from "./form";

export const metadata = { title: "Yoklama" };

async function View({ searchParams }: { searchParams: Promise<{ kod?: string }> }) {
  const { kod } = await searchParams;
  if (!(await getCurrentUser())) redirect(`/giris?sonra=${encodeURIComponent(kod ? `/yoklama?kod=${kod.slice(0, 100)}` : "/yoklama")}`);
  const user = await requireUserPage();
  return (
    <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <p className="eyebrow text-center">QR yoklama</p>
      <h1 className="text-center font-display text-3xl font-bold">Selam {user.fullName.split(" ")[0]}!</h1>
      {kod ? <CheckIn code={kod.slice(0, 100)} /> : <p className="text-center text-muted">Eğitmenin ekrandaki QR kodunu telefon kameranla okut; bu sayfa açılır ve yoklaman kaydedilir. Kod süreli ve tek kişiliktir.</p>}
      <Link href="/panel/kamp" className="btn-ghost justify-center">Eğitim sayfama dön</Link>
    </main>
  );
}

export default function Page(props: PageProps<"/yoklama">) {
  return <Suspense fallback={<p className="p-10 text-center font-pixel text-muted">Yükleniyor…</p>}><View searchParams={props.searchParams as Promise<{ kod?: string }>} /></Suspense>;
}
