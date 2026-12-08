import { Suspense } from "react";
import { requireUserPage } from "@/lib/auth/current";
import { logoutAction } from "@/app/(auth)/actions";

export const metadata = { title: "Panel" };

async function Welcome() {
  const user = await requireUserPage();
  return (
    <div className="flex items-center justify-between">
      <h1 className="text-2xl font-semibold">Hoş geldin, {user.fullName}</h1>
      <form action={logoutAction}>
        <button className="rounded-lg border px-3 py-1.5 text-sm">Çıkış yap</button>
      </form>
    </div>
  );
}

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-5xl p-6">
      <Suspense fallback={<p>Yükleniyor…</p>}><Welcome /></Suspense>
    </main>
  );
}
