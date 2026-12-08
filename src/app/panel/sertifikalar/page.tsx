import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { myCertificates } from "@/modules/certificate/certificate.service";
import { Badge, Empty, PageShell, fmtDay } from "@/components/ui";
import { PixelIcon } from "@/components/pixel-icon";

export const metadata = { title: "Sertifikalarım" };
const TYPE_TR: Record<string, string> = { PARTICIPANT: "Katılım", INSTRUCTOR: "Eğitmen", ASSISTANT_INSTRUCTOR: "Yardımcı eğitmen", JURY: "Jüri", AWARD: "Başarı" };

async function List() {
  await requireUserPage();
  const certs = await myCertificates(await getPrincipal());
  if (!certs.length) return <Empty>Etkinliği tamamladığında belgelerin burada parlayacak.</Empty>;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {certs.map((c) => (
        <li key={c.id} className={`pixel-corners relative overflow-hidden p-6 ${c.revokedAt ? "bg-bg-2 opacity-60" : "bg-gradient-to-br from-violet/40 to-panel"}`}>
          <PixelIcon name="star" size={64} className="absolute -right-2 -top-2 text-lime/15" />
          <p className="eyebrow">{c.event.name} · {c.event.year}</p>
          <h2 className="mt-1 font-display text-2xl font-bold">{TYPE_TR[c.type]}{c.detail ? ` · ${c.detail}` : ""}</h2>
          <p className="mt-1 font-pixel text-xs text-muted">Seri: {c.serial} · {fmtDay.format(c.issuedAt)}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {c.revokedAt ? <Badge tone="danger">İptal edildi</Badge> : (
              <>
                <a href={`/api/certificates/${c.id}/pdf`} className="btn-primary py-2">PDF indir</a>
                <Link href={`/belge-dogrula/${c.serial}`} className="btn-ghost">Doğrulama sayfası</Link>
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <PageShell eyebrow="Ödül kasası" title="Sertifikalarım">
      <Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><List /></Suspense>
    </PageShell>
  );
}
