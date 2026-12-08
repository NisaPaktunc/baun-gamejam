import { Suspense } from "react";
import { SiteHeader } from "@/components/ui";
import { verifyCertificate } from "@/modules/certificate/certificate.service";

export const metadata = { title: "Belge doğrulama" };

async function Result({ params }: { params: Promise<{ serial: string }> }) {
  const { serial } = await params;
  const r = await verifyCertificate(decodeURIComponent(serial).slice(0, 20));
  if (!r.valid)
    return <p role="alert" className="pixel-corners bg-danger/10 p-4 text-danger">{r.reason === "REVOKED" ? "Bu belge iptal edilmiştir ve geçersizdir." : "Belge bulunamadı."}</p>;
  return (
    <div role="status" className="pixel-corners bg-lime/10 p-4 text-ink">
      <p className="font-pixel text-lime">✓ Geçerli belge</p>
      <p>{r.name} · {r.event}</p>
      <p className="text-sm">Belge no: {r.serial} · {r.issuedAt.toLocaleDateString("tr-TR")}</p>
    </div>
  );
}

export default function Page(props: PageProps<"/belge-dogrula/[serial]">) {
  return (
    <>
      <SiteHeader />
      <main className="relative z-10 mx-auto w-full max-w-lg space-y-4 p-6">
        <p className="eyebrow">QR doğrulama</p>
        <h1 className="font-display text-4xl font-bold">Belge doğrulama</h1>
        <Suspense fallback={<p className="font-pixel text-muted">Kontrol ediliyor…</p>}><Result params={props.params} /></Suspense>
      </main>
    </>
  );
}
