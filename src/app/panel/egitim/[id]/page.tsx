import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { sessionRoster } from "@/modules/training/training.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, PageShell, Panel, fmtDate, inputCls } from "@/components/ui";
import { markAction } from "../actions";
import { QrPanel } from "./qr";

const ST: Record<string, { l: string; t: "lime" | "violet" | "muted" | "danger" }> = { PRESENT: { l: "Katıldı", t: "lime" }, LATE: { l: "Geç", t: "violet" }, EXCUSED: { l: "Mazeretli", t: "muted" }, ABSENT: { l: "Gelmedi", t: "danger" } };

async function Roster({ params }: { params: Promise<{ id: string }> }) {
  await requireUserPage();
  const { id } = await params;
  const r = await sessionRoster(await getPrincipal(), id).catch((e) => { if (e instanceof AppError && ["NOT_FOUND", "FORBIDDEN"].includes(e.code)) notFound(); throw e; });
  const present = r.roster.filter((x) => x.status === "PRESENT" || x.status === "LATE").length;
  return (
    <PageShell wide eyebrow={`${r.session.event.name} · ${fmtDate.format(r.session.startsAt)} · ${r.session.location}`} title={r.session.title}
      actions={<Link href="/panel/egitim" className="btn-ghost">← Eğitimlerim</Link>}>
      <div className="grid gap-6 lg:grid-cols-12">
        <Panel title="QR yoklama" className="lg:col-span-5"><QrPanel sessionId={r.session.id} /></Panel>
        <Panel title={`Katılımcılar · ${present}/${r.roster.length}`} className="lg:col-span-7">
          <ul className="divide-y divide-line">
            {r.roster.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="min-w-40 flex-1">{u.name}</span>
                {u.status ? <Badge tone={ST[u.status].t}>{ST[u.status].l}{u.method === "QR" ? " · QR" : ""}</Badge> : <Badge>Kayıt yok</Badge>}
                <MiniForm action={markAction} submit="Kaydet" ghost className="flex items-center gap-1.5">
                  <input type="hidden" name="sessionId" value={r.session.id} /><input type="hidden" name="userId" value={u.id} />
                  <select name="status" defaultValue={u.status ?? "PRESENT"} className={`${inputCls} w-auto! py-1.5`} aria-label={`${u.name} durumu`}>
                    {Object.entries(ST).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}
                  </select>
                  {u.status && <input name="reason" placeholder="Değişiklik gerekçesi" className={`${inputCls} w-40! py-1.5`} aria-label="Gerekçe" />}
                </MiniForm>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </PageShell>
  );
}

export default function Page(props: PageProps<"/panel/egitim/[id]">) {
  return <Suspense fallback={<p className="p-10 font-pixel text-muted">Yükleniyor…</p>}><Roster params={props.params} /></Suspense>;
}
