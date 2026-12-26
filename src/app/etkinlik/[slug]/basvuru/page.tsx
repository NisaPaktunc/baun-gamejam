import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser, getPrincipal, requireUserPage } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { applicationFormContext } from "@/modules/application/application.service";
import { Badge, Empty, PageShell, Panel, STATUS_TR, SiteHeader, fmtDate } from "@/components/ui";
import { ApplicationForm } from "./form";

export const metadata = { title: "Başvuru" };

async function View({ params }: { params: Promise<{ slug: string }> }) {
  // Ziyaretçi formu girişsiz görür; giriş yapmış kullanıcı için oturum kuralları (zorunlu şifre değişikliği) geçerli.
  if (await getCurrentUser()) await requireUserPage();
  const { slug } = await params;
  const c = await applicationFormContext(await getPrincipal(), slug).catch((e) => { if (e instanceof AppError && e.code === "NOT_FOUND") notFound(); throw e; });
  const steps = c.guest
    ? ["Formu doldur, transkriptini (PDF) ekle. Hesap ya da şifre gerekmez.", "Başvurular puanlanır, sonuç e-postana gelir.", "Seçilirsen e-postadaki bağlantıyla şifreni belirler, panele girersin."]
    : ["Formu doldur, transkriptini (PDF) ekle.", "Son tarihe kadar başvurunu güncelleyebilirsin.", "Değerlendirme sonucunu panelinden takip et."];
  return (
    <PageShell wide eyebrow={c.event.name} title={c.mine ? "Başvurun" : "Başvuru formu"}
      actions={c.event.deadline && <Badge tone={c.open ? "lime" : "muted"}>{c.open ? `Son: ${fmtDate.format(c.event.deadline)}` : "Başvuru kapalı"}</Badge>}>
      {c.mine && <p className="flex items-center gap-2 text-muted">Durum: <Badge tone={STATUS_TR[c.mine.status]?.tone}>{STATUS_TR[c.mine.status]?.label ?? c.mine.status}</Badge></p>}
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="space-y-4 lg:order-2 lg:col-span-4">
          <Panel title="Nasıl başvurulur?">
            <ol className="space-y-3">
              {steps.map((t, i) => (
                <li key={t} className="flex gap-3"><span className="font-pixel text-lime">{i + 1}</span><span>{t}</span></li>
              ))}
            </ol>
          </Panel>
          <Panel title="Bilmen gerekenler">
            <ul className="space-y-2 text-sm text-muted">
              <li>Kimler: <span className="text-ink">@{c.allowedEmailDomains.join(", @")}</span> e-postası olan öğrenciler</li>
              <li>Kontenjan: <span className="text-ink">{c.quotas.programmer} yazılımcı · {c.quotas.designer} tasarımcı</span></li>
              {c.event.deadline && <li>Son başvuru: <span className="text-ink">{fmtDate.format(c.event.deadline)}</span></li>}
              <li>Transkript: yalnızca PDF, en fazla {Math.min(c.transcriptMaxMb, Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB))} MB</li>
            </ul>
            <Link href={`/etkinlik/${c.event.slug}`} className="mt-4 inline-block text-sm underline">Etkinlik ayrıntıları</Link>
          </Panel>
          {c.guest && (
            <p className="text-sm text-muted">Seçilen katılımcı ya da etkinlik ekibindensen <Link href="/giris" className="text-lime underline">giriş yap</Link>.</p>
          )}
        </aside>
        <div className="lg:order-1 lg:col-span-8">
          {c.canEdit ? (
            <Panel><ApplicationForm eventId={c.event.id} maxMb={Math.min(c.transcriptMaxMb, Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB))} faculties={c.faculties} formFields={c.formFields} mine={c.mine} guest={c.guest} emailDomains={c.allowedEmailDomains} teams={c.teams} /></Panel>
          ) : (
            <Empty action={<Link href={c.mine ? "/panel/basvurularim" : "/etkinlikler"} className="btn-ghost">{c.mine ? "Başvurularım" : "Diğer etkinlikler"}</Link>}>
              {c.mine ? "Başvurun alındı. Son tarih geçtiği ya da değerlendirme başladığı için artık düzenlenemez." : "Bu etkinlik için başvuru dönemi şu an açık değil."}
            </Empty>
          )}
        </div>
      </div>
    </PageShell>
  );
}

export default function Page(props: PageProps<"/etkinlik/[slug]/basvuru">) {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<p className="p-10 font-pixel text-muted">Yükleniyor…</p>}><View params={props.params} /></Suspense>
    </>
  );
}
