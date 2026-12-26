import { Suspense } from "react";
import Link from "next/link";
import { AppError } from "@/lib/errors";
import { trackApplication } from "@/modules/application/application.service";
import { Badge, Empty, PageShell, Panel, STATUS_TR, SiteHeader, fmtDate } from "@/components/ui";
import { ApplicationForm } from "../etkinlik/[slug]/basvuru/form";

export const metadata = { title: "Başvurum", robots: { index: false } };

const NEXT: Record<string, string> = {
  SUBMITTED: "Başvurun bize ulaştı. Değerlendirme başlayınca burada görürsün.",
  UNDER_REVIEW: "Organizatörler başvurunu değerlendiriyor. Sonuç e-postana da gelecek.",
  WAITLISTED: "Yedek listedesin. Yer açılırsa sırayla davet ediyoruz; davet e-postana gelir.",
  REJECTED: "Bu yıl kabul edemedik. Sonraki etkinlikte tekrar başvurursan önceliğin olur.",
  WITHDRAWN: "Bu başvuru artık geçerli değil: katılım reddedildi ya da onay süresi doldu.",
};

async function View({ searchParams }: { searchParams: Promise<{ kod?: string; kaydedildi?: string }> }) {
  const { kod = "", kaydedildi } = await searchParams;
  const a = await trackApplication(kod).catch((e) => { if (e instanceof AppError && e.code === "NOT_FOUND") return null; throw e; });
  if (!a) return (
    <PageShell title="Başvuru bulunamadı">
      <Empty action={<Link href="/etkinlikler" className="btn-ghost">Etkinliklere dön</Link>}>Bağlantı eksik ya da hatalı. Başvuru e-postandaki bağlantıyı olduğu gibi aç.</Empty>
    </PageShell>
  );
  const st = STATUS_TR[a.status];
  return (
    <PageShell eyebrow={a.event.name} title="Başvurum">
      {kaydedildi && <p role="status" className="pixel-corners border-l-4 border-lime bg-lime/10 p-4">Değişikliklerin kaydedildi.</p>}
      <Panel>
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-display text-2xl font-bold">Selam {a.firstName}</p>
          <Badge tone={st?.tone}>{st?.label ?? a.status}</Badge>
        </div>
        <p className="mt-2 text-muted">Gönderim: {fmtDate.format(a.submittedAt)} · {a.category === "PROGRAMMER" ? "Yazılımcı" : "Tasarımcı"}</p>
        {a.status === "ACCEPTED" ? (
          <div className="mt-4 space-y-3">
            <p>{a.invitation?.status === "PENDING" ? `Kabul edildin! Katılımını ${fmtDate.format(a.invitation.deadline)} tarihine kadar giriş yapıp onayla.` : "Kabul edildin ve katılımını onayladın."}</p>
            {a.hasAccount ? <Link href="/panel/basvurularim" className="btn-primary">Giriş yap ▸</Link>
              : <><p className="text-sm text-muted">Şifreni, kabul e-postandaki bağlantıyla belirlersin.</p><Link href="/sifremi-unuttum" className="btn-primary">Bağlantı gelmediyse yenisini iste ▸</Link></>}
          </div>
        ) : <p className="mt-4">{NEXT[a.status]}</p>}
        {a.hasAccount && a.status === "SUBMITTED" && <Link href="/panel/basvurularim" className="btn-ghost mt-4">Düzenlemek için giriş yap</Link>}
      </Panel>
      {a.form && (
        <Panel title="Bilgilerini düzenle">
          {a.form.event.deadline && <p className="mb-6 text-sm text-muted">{fmtDate.format(a.form.event.deadline)} tarihine kadar değiştirebilirsin. E-posta adresi değişmez.</p>}
          <ApplicationForm eventId={a.form.event.id} maxMb={Math.min(a.form.transcriptMaxMb, Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB))} faculties={a.form.faculties} formFields={a.form.formFields} mine={a.form.mine} trackCode={kod} teams={a.form.teams} />
        </Panel>
      )}
    </PageShell>
  );
}

export default function Page(props: PageProps<"/basvuru-takip">) {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<p className="p-10 text-muted">Yükleniyor…</p>}><View searchParams={props.searchParams as Promise<{ kod?: string; kaydedildi?: string }>} /></Suspense>
    </>
  );
}
