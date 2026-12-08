import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { applicationFormContext } from "@/modules/application/application.service";
import { Badge, Empty, PageShell, Panel, STATUS_TR, SiteHeader, fmtDate } from "@/components/ui";
import { ApplicationForm } from "./form";

export const metadata = { title: "Başvuru" };

async function View({ params }: { params: Promise<{ slug: string }> }) {
  await requireUserPage();
  const { slug } = await params;
  const c = await applicationFormContext(await getPrincipal(), slug).catch((e) => { if (e instanceof AppError && e.code === "NOT_FOUND") notFound(); throw e; });
  return (
    <PageShell eyebrow={c.event.name} title={c.mine ? "Başvurun" : "Başvuru formu"}
      actions={c.event.deadline && <Badge tone={c.open ? "lime" : "muted"}>{c.open ? `Son: ${fmtDate.format(c.event.deadline)}` : "Başvuru kapalı"}</Badge>}>
      {c.mine && <p className="flex items-center gap-2 text-muted">Durum: <Badge tone={STATUS_TR[c.mine.status]?.tone}>{STATUS_TR[c.mine.status]?.label ?? c.mine.status}</Badge></p>}
      {c.canEdit ? (
        <Panel><ApplicationForm eventId={c.event.id} maxMb={c.transcriptMaxMb} faculties={c.faculties} formFields={c.formFields} mine={c.mine} /></Panel>
      ) : (
        <Empty action={<Link href="/panel/basvurularim" className="btn-ghost">Başvurularım</Link>}>
          {c.mine ? "Başvurun alındı. Son tarih geçtiği ya da değerlendirme başladığı için artık düzenlenemez." : "Bu etkinlik için başvuru dönemi şu an açık değil."}
        </Empty>
      )}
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
