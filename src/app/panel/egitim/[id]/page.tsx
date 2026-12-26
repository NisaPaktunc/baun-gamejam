import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { sessionInsights, sessionRoster } from "@/modules/training/training.service";
import { attendanceHistory } from "@/modules/training/attendance.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, PageShell, Panel, fmtDate, inputCls } from "@/components/ui";
import { answerAction, markAction, materialAction, removeMaterialAction, warningsAction } from "../actions";
import { QrPanel } from "./qr";

const MAT: Record<string, string> = { NOTE: "Not", SLIDES: "Sunum", PDF: "PDF", SOURCE: "Kaynak kod", VIDEO: "Video", LINK: "Bağlantı" };
const ST: Record<string, { l: string; t: "lime" | "violet" | "muted" | "danger" }> = { PRESENT: { l: "Katıldı", t: "lime" }, LATE: { l: "Geç", t: "violet" }, EXCUSED: { l: "Mazeretli", t: "muted" }, ABSENT: { l: "Gelmedi", t: "danger" } };

async function Roster({ params }: { params: Promise<{ id: string }> }) {
  await requireUserPage();
  const { id } = await params;
  const r = await sessionRoster(await getPrincipal(), id).catch((e) => { if (e instanceof AppError && ["NOT_FOUND", "FORBIDDEN"].includes(e.code)) notFound(); throw e; });
  const [ins, hist] = await Promise.all([sessionInsights(await getPrincipal(), id), attendanceHistory(await getPrincipal(), id)]);
  const changes = hist.flatMap((a) => a.changes.map((c) => ({ ...c, name: a.user.fullName }))).sort((a, b) => +b.createdAt - +a.createdAt);
  const present = r.roster.filter((x) => x.status === "PRESENT" || x.status === "LATE").length;
  return (
    <PageShell wide eyebrow={`${r.session.event.name} · ${fmtDate.format(r.session.startsAt)} · ${r.session.location}`} title={r.session.title}
      actions={<Link href="/panel/egitim" className="btn-ghost">← Derslerim</Link>}>
      <div className="grid gap-6 lg:grid-cols-12">
        <Panel title="QR yoklama" className="lg:col-span-5"><QrPanel sessionId={r.session.id} /></Panel>
        <Panel title={`Katılımcılar · ${present}/${r.roster.length}`} className="lg:col-span-7">
          <ul className="divide-y divide-line">
            {r.roster.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="min-w-40 flex-1">{u.name}</span>
                {u.status ? <Badge tone={ST[u.status].t}>{ST[u.status].l}{u.method === "QR" ? " · QR" : ""}</Badge> : <Badge>Kayıt yok</Badge>}
                <MiniForm action={markAction} submit="Kaydet" ghost className="flex flex-wrap items-center gap-1.5">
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
        <Panel title="Materyaller" className="lg:col-span-6">
          <ul className="mb-3 space-y-1 text-sm">{ins.materials.map((m) => <li key={m.id} className="flex flex-wrap items-center gap-2"><a href={m.url ?? `/api/files/${m.fileId}`} target="_blank" rel="noopener noreferrer" className="hover:text-lime">{m.title} {m.url ? "↗" : "↓"}</a> <span className="text-muted">· {MAT[m.kind] ?? m.kind}</span><MiniForm action={removeMaterialAction} submit="Kaldır" ghost confirm="Materyal kaldırılsın mı?" className="ml-auto"><input type="hidden" name="materialId" value={m.id} /></MiniForm></li>)}{!ins.materials.length && <li className="text-muted">Henüz materyal yok.</li>}</ul>
          <MiniForm action={materialAction} submit="Ekle" className="grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="sessionId" value={r.session.id} />
            <input name="title" required minLength={2} placeholder="Başlık" className={inputCls} aria-label="Materyal başlığı" />
            <select name="kind" className={inputCls} aria-label="Tür"><option value="SLIDES">Sunum</option><option value="LINK">Bağlantı</option><option value="VIDEO">Video</option><option value="SOURCE">Kaynak kod</option><option value="PDF">PDF</option><option value="NOTE">Not</option></select>
            <input name="url" type="url" placeholder="https://… (veya aşağıdan dosya seçin)" className={`${inputCls} sm:col-span-2`} aria-label="Bağlantı" />
            <label className="sm:col-span-2"><span className="eyebrow">Dosya (PDF, görsel veya .zip)</span><input name="file" type="file" accept="application/pdf,image/png,image/jpeg,.zip" className={inputCls} /></label>
          </MiniForm>
        </Panel>
        <Panel title={`Değerlendirme · ${ins.feedback.count} yanıt${ins.feedback.average ? ` · ort. ${ins.feedback.average}/5` : ""}`} className="lg:col-span-6">
          {!ins.feedback.comments.length ? <p className="text-sm text-muted">Henüz yorum yok.</p> : <ul className="space-y-1 text-sm">{ins.feedback.comments.map((c, i) => <li key={i} className="pixel-corners bg-bg-2 p-2">“{c}”</li>)}</ul>}
          <p className="mt-2 text-xs text-muted">Değerlendirmeler isimsiz gösterilir.</p>
        </Panel>
        <Panel title={`Soru-cevap · ${ins.questions.filter((q) => !q.answer).length} cevapsız`} className="lg:col-span-7">
          <ul className="space-y-3">
            {ins.questions.map((q) => (
              <li key={q.id} className="pixel-corners bg-bg-2 p-3 text-sm">
                <p><span className="font-semibold">{q.asker}:</span> {q.body}</p>
                {q.answer ? <p className="mt-1 text-lime">↳ {q.answer}</p> : (
                  <MiniForm action={answerAction} submit="Cevapla" ghost className="mt-2 flex gap-2"><input type="hidden" name="questionId" value={q.id} /><input name="answer" required placeholder="Cevabın" className={`${inputCls} py-1.5`} aria-label="Cevap" /></MiniForm>
                )}
              </li>
            ))}
            {!ins.questions.length && <li className="text-sm text-muted">Soru yok.</li>}
          </ul>
        </Panel>
        <Panel title="Yoklama değişiklik geçmişi" className="lg:col-span-5">
          <ul className="space-y-1 text-sm">{changes.map((c) => <li key={c.id}>{c.name}: <span className="text-muted">{ST[c.oldStatus]?.l} → {ST[c.newStatus]?.l} · {fmtDate.format(c.createdAt)}{c.reason ? ` · “${c.reason}”` : ""}</span></li>)}{!changes.length && <li className="text-muted">Değişiklik yok.</li>}</ul>
          <MiniForm action={warningsAction} submit="Eşiğin altındakilere devam uyarısı gönder" ghost className="mt-4 flex"><input type="hidden" name="eventId" value={r.session.eventId} /></MiniForm>
        </Panel>
      </div>
    </PageShell>
  );
}

export default function Page(props: PageProps<"/panel/egitim/[id]">) {
  return <Suspense fallback={<p className="p-10 font-pixel text-muted">Yükleniyor…</p>}><Roster params={props.params} /></Suspense>;
}
