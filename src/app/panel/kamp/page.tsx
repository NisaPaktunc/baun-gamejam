import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { parseSettings } from "@/modules/event/event.service";
import { campView } from "@/modules/training/training.service";
import { attendanceSummary } from "@/modules/training/attendance.service";
import { getCreativeInputs } from "@/modules/team/creative.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Empty, PageShell, Panel, fmtDate, inputCls } from "@/components/ui";
import { creativeAction, feedbackAction, questionAction } from "./actions";

export const metadata = { title: "Eğitim" };
const ATT: Record<string, { l: string; t: "lime" | "violet" | "muted" | "danger" }> = { PRESENT: { l: "Katıldın", t: "lime" }, LATE: { l: "Geç", t: "violet" }, EXCUSED: { l: "Mazeretli", t: "muted" }, ABSENT: { l: "Gelmedin", t: "danger" } };
const KIND: Record<string, string> = { concept: "Kavram", color: "Renk", sentence: "Cümle" };
const MAT: Record<string, string> = { NOTE: "Not", SLIDES: "Sunum", PDF: "PDF", SOURCE: "Kaynak kod", VIDEO: "Video", LINK: "Bağlantı" };

async function Camp() {
  await requireUserPage();
  const p = await getPrincipal();
  const eventIds = p!.roles.filter((r) => r.role === "PARTICIPANT" && r.eventId).map((r) => r.eventId as string);
  const event = eventIds.length ? await db.event.findFirst({ where: { id: { in: eventIds }, status: "PUBLISHED" }, orderBy: { year: "desc" }, select: { id: true, name: true, settings: true, phases: { where: { type: "JAM" }, select: { startsAt: true } } } }) : null;
  if (!event) return <PageShell title="Eğitim"><Empty action={<Link href="/etkinlikler" className="btn-primary">Etkinliklere göz at</Link>}>Henüz kabul edildiğin aktif bir etkinlik yok.</Empty></PageShell>;

  const settings = parseSettings(event.settings);
  const jamStart = event.phases[0]?.startsAt ?? null;
  const creativeOpen = !jamStart || new Date() < jamStart;
  const [sessions, att, mine, membership] = await Promise.all([
    campView(p, event.id), attendanceSummary(p, event.id), getCreativeInputs(p, event.id, p!.id),
    db.teamMember.findUnique({ where: { eventId_userId: { eventId: event.id, userId: p!.id } }, select: { team: { select: { name: true, members: { select: { userId: true, user: { select: { fullName: true } } } } } } } }),
  ]);
  const teammates = membership ? await Promise.all(membership.team.members.filter((m) => m.userId !== p!.id).map(async (m) => ({ name: m.user.fullName.split(" ")[0], inputs: await getCreativeInputs(p, event.id, m.userId) }))) : [];
  const val = (kind: string, i: number) => mine.find((x) => x.kind === kind && x.index === i)?.value ?? "";
  const now = new Date();

  return (
    <PageShell wide eyebrow={event.name} title="Eğitim"
      actions={<Link href="/yoklama" className="btn-primary">QR ile yoklama ver ▸</Link>}>
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="surface p-4 sm:col-span-2"><p className="eyebrow">Devam oranı</p>
          <p className="mt-1 font-display text-4xl font-bold">{att.total ? `%${att.rate}` : "—"} <span className={`text-xs font-semibold ${att.meetsRequirement ? "text-lime" : "text-danger"}`}>{att.total ? (att.meetsRequirement ? "sertifika yolunda" : `eşik %${settings.attendance.minRatePercent}`) : "henüz eğitim yok"}</span></p>
          {att.warning && att.total > 0 && <p className="mt-1 text-sm text-danger">Uyarı: devam oranın %{settings.attendance.warnBelowPercent} uyarı eşiğinin altında.</p>}
        </div>
        <div className="surface p-4"><p className="eyebrow">Katıldın</p><p className="mt-1 font-display text-4xl font-bold">{att.attended}/{att.total}</p></div>
        <div className="surface p-4"><p className="eyebrow">Geç · mazeretli · devamsız</p><p className="mt-1 font-display text-4xl font-bold">{att.late}·{att.excused}·{att.absent}</p></div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-8">
          <h2 className="eyebrow">Program</h2>
          {!sessions.length && <Empty>Program henüz yayınlanmadı.</Empty>}
          {sessions.map((s) => {
            const started = s.startsAt <= now;
            return (
              <article key={s.id} className="surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="text-xs font-semibold text-muted">{fmtDate.format(s.startsAt)} · {s.location} · {s.plannedMinutes} dk</p>
                    <h3 className="font-display text-xl font-bold">{s.title}</h3>
                    <p className="text-sm text-muted">{s.staff.map((x) => `${x.name} (${x.role === "INSTRUCTOR" ? "eğitmen" : "yardımcı"})`).join(", ")}</p></div>
                  {s.myAttendance ? <Badge tone={ATT[s.myAttendance.status].t}>{ATT[s.myAttendance.status].l}{s.myAttendance.method === "QR" ? " · QR" : ""}</Badge> : <Badge>{started ? "Kayıt yok" : "Yaklaşıyor"}</Badge>}
                </div>
                {s.description && <p className="mt-2 text-sm">{s.description}</p>}
                {s.materials.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">{s.materials.map((m) => <li key={m.id}>{m.url ? <a href={m.url} target="_blank" rel="noopener noreferrer" className="pixel-corners inline-block bg-bg-2 px-3 py-1.5 text-sm hover:text-lime">{MAT[m.kind] ?? m.kind} · {m.title} ↗</a> : m.fileId ? <a href={`/api/files/${m.fileId}`} className="pixel-corners inline-block bg-bg-2 px-3 py-1.5 text-sm hover:text-lime">{MAT[m.kind] ?? m.kind} · {m.title} ↓</a> : <span className="pixel-corners inline-block bg-bg-2 px-3 py-1.5 text-sm">{m.title}</span>}</li>)}</ul>
                )}
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-lavender">Soru-cevap · {s.questions.length}</summary>
                  <ul className="mt-2 space-y-2 text-sm">
                    {s.questions.map((q) => <li key={q.id} className="pixel-corners bg-bg-2 p-3"><p><span className="font-semibold">{q.mine ? "Sen" : q.asker}:</span> {q.body}</p>{q.answer ? <p className="mt-1 text-lime">↳ {q.answer}</p> : <p className="mt-1 text-xs text-muted">Cevap bekleniyor</p>}</li>)}
                  </ul>
                  <MiniForm action={questionAction} submit="Sor" ghost className="mt-2 flex gap-2"><input type="hidden" name="sessionId" value={s.id} /><input name="body" required minLength={3} maxLength={2000} placeholder="Eğitmene sorunu yaz…" className={`${inputCls} py-1.5`} aria-label="Soru" /></MiniForm>
                </details>
                {started && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-lavender">{s.myFeedback ? `Değerlendirmen: ${"★".repeat(s.myFeedback.rating)}` : "Eğitimi değerlendir"}</summary>
                    <MiniForm action={feedbackAction} submit="Kaydet" ghost className="mt-2 flex flex-wrap gap-2">
                      <input type="hidden" name="sessionId" value={s.id} />
                      <select name="rating" defaultValue={s.myFeedback?.rating ?? 5} className={`${inputCls} w-auto! py-1.5`} aria-label="Puan">{[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{"★".repeat(r)}</option>)}</select>
                      <input name="comment" defaultValue={s.myFeedback?.comment ?? ""} maxLength={1000} placeholder="Yorum (isteğe bağlı)" className={`${inputCls} py-1.5`} aria-label="Yorum" />
                    </MiniForm>
                  </details>
                )}
              </article>
            );
          })}
        </section>

        <aside className="space-y-6 lg:col-span-4">
          <Panel title="Yaratıcı girdilerin">
            <p className="mb-3 text-sm text-muted">{creativeOpen ? `Jam başlangıcına kadar (${jamStart ? fmtDate.format(jamStart) : "tarih açıklanacak"}) düzenleyebilirsin.` : "Süre doldu; girdilerin kilitlendi."} Takımlar kurulana kadar kimse göremez; sonra yalnızca takım arkadaşların görür.</p>
            {creativeOpen ? (
              <MiniForm action={creativeAction} submit="Girdileri kaydet" className="space-y-2">
                <input type="hidden" name="eventId" value={event.id} />
                {settings.creativeInputs.flatMap((r) => Array.from({ length: r.count }, (_, i) => (
                  <label key={`${r.kind}.${i}`} className="block"><span className="eyebrow">{KIND[r.kind]} {r.count > 1 ? i + 1 : ""}</span>
                    {r.kind === "color" ? (
                      <input type="color" name={`${r.kind}.${i}`} defaultValue={val(r.kind, i) || "#7c3aed"} className="h-10 w-full cursor-pointer bg-bg-2" />
                    ) : <input name={`${r.kind}.${i}`} defaultValue={val(r.kind, i)} maxLength={r.kind === "sentence" ? 300 : 60} placeholder={r.kind === "sentence" ? "Bir cümle…" : "ör. yankı"} className={inputCls} />}
                  </label>
                )))}
              </MiniForm>
            ) : (
              <ul className="space-y-2">{mine.map((x) => (
                <li key={`${x.kind}.${x.index}`} className="flex items-center gap-2 text-sm"><span className="w-16 text-muted">{KIND[x.kind]}</span>
                  {x.kind === "color" ? <span title={x.value} className="inline-block h-5 w-10 ring-1 ring-line" style={{ background: x.value }} /> : x.value}</li>
              ))}{!mine.length && <li className="text-sm text-muted">Girdi göndermedin.</li>}</ul>
            )}
          </Panel>
          {membership && (
            <Panel title={`${membership.team.name} · takım girdileri`}>
              {teammates.map((t) => (
                <div key={t.name} className="mb-3">
                  <p className="font-semibold">{t.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">{t.inputs.length ? t.inputs.map((x) => x.kind === "color" ? <span key={`${x.kind}${x.index}`} title={x.value} className="inline-block h-5 w-5 ring-1 ring-line" style={{ background: x.value }} /> : <span key={`${x.kind}${x.index}`} className="pixel-corners bg-bg-2 px-2 py-0.5">{x.value}</span>) : <span className="text-muted">Girdi yok</span>}</div>
                </div>
              ))}
            </Panel>
          )}
        </aside>
      </div>
    </PageShell>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="p-10 font-pixel text-muted">Yükleniyor…</p>}><Camp /></Suspense>;
}
