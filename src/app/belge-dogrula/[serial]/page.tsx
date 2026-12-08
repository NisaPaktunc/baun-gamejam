import { Suspense } from "react";
import { verifyCertificate } from "@/modules/certificate/certificate.service";

export const metadata = { title: "Belge doğrulama" };

async function Result({ params }: { params: Promise<{ serial: string }> }) {
  const { serial } = await params;
  const r = await verifyCertificate(decodeURIComponent(serial).slice(0, 20));
  if (!r.valid)
    return <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">{r.reason === "REVOKED" ? "Bu belge iptal edilmiştir ve geçersizdir." : "Belge bulunamadı."}</p>;
  return (
    <div role="status" className="rounded-lg bg-emerald-50 p-4 text-emerald-900">
      <p className="font-semibold">Geçerli belge</p>
      <p>{r.name} · {r.event}</p>
      <p className="text-sm">Belge no: {r.serial} · {r.issuedAt.toLocaleDateString("tr-TR")}</p>
    </div>
  );
}

export default function Page(props: PageProps<"/belge-dogrula/[serial]">) {
  return (
    <main className="mx-auto w-full max-w-lg p-6">
      <h1 className="mb-4 text-2xl font-semibold">Belge doğrulama</h1>
      <Suspense fallback={<p>Kontrol ediliyor…</p>}><Result params={props.params} /></Suspense>
    </main>
  );
}
