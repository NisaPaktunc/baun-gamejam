import Link from "next/link";
import { Suspense } from "react";
import { listPublicEvents } from "@/modules/event/event.service";

export const metadata = { title: "Etkinlikler" };

async function List() {
  const events = await listPublicEvents();
  if (events.length === 0) return <p>Henüz yayınlanmış etkinlik yok.</p>;
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {events.map((e) => (
        <li key={e.id} className="rounded-xl border p-4" style={{ borderTop: `6px solid ${e.themes[0]?.primaryColor ?? "#4f46e5"}` }}>
          <Link href={`/etkinlik/${e.slug}`} className="text-lg font-semibold">{e.name}</Link>
          <p className="text-sm opacity-70">{e.year} · {e.status === "ARCHIVED" ? "Arşiv" : "Aktif"}</p>
        </li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-4xl p-6">
      <h1 className="mb-6 text-3xl font-bold">Etkinlikler</h1>
      <Suspense fallback={<p>Yükleniyor…</p>}><List /></Suspense>
    </main>
  );
}
