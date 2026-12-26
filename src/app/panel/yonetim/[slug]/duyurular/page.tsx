import { Suspense } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { eventAnnouncements } from "@/modules/announce/announce.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Empty, Panel, ROLE_TR, fmtDate, inputCls } from "@/components/ui";
import { emailTemplates, outboxStatus } from "@/modules/notify/notify.service";
import { announceAction, emailTemplateAction, resetTemplateAction, retryEmailsAction } from "../actions";

const TPL_TR: Record<string, string> = { "application.received": "Başvuru alındı", reminder: "Hatırlatma", "application.accepted": "Başvuru kabul edildi", "application.waitlisted": "Yedek listeye alındı", "application.rejected": "Başvuru reddedildi", announcement: "Duyuru", "staff.invited": "Ekip daveti" };

async function Announcements({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const [list, mail, templates] = await Promise.all([eventAnnouncements(p, e.id), outboxStatus(p, e.id), emailTemplates(p, e.id)]);
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Panel title="Yeni duyuru" className="lg:col-span-5">
        <MiniForm action={announceAction} submit="Yayınla" className="space-y-3">
          <input type="hidden" name="eventId" value={e.id} />
          <input name="title" required minLength={3} maxLength={150} placeholder="Başlık" className={inputCls} aria-label="Başlık" />
          <textarea name="body" required rows={5} maxLength={10000} placeholder="Duyuru metni" className={inputCls} aria-label="Metin" />
          <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <legend className="eyebrow mb-1">Hedef kitle</legend>
            {["PARTICIPANT", "APPLICANT", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY", "ORGANIZER"].map((r) => (
              <label key={r} className="flex items-center gap-1.5"><input type="checkbox" name="audience" value={r} defaultChecked={r === "PARTICIPANT"} className="accent-lime" />{ROLE_TR[r]}</label>
            ))}
          </fieldset>
          <label className="block"><span className="eyebrow">Yayın zamanı (boşsa hemen)</span><input type="datetime-local" name="publishAt" className={inputCls} /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="sendEmail" className="accent-lime" /> E-posta ile de gönder</label>
        </MiniForm>
      </Panel>
      <section className="space-y-2 lg:col-span-7">
        {!list.length ? <Empty>Henüz duyuru yok.</Empty> : list.map((a) => (
          <article key={a.id} className="pixel-corners border-l-4 border-violet bg-panel p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="flex-1 font-semibold">{a.title}</h3>
              {a.publishAt > new Date() ? <Badge tone="violet">Zamanlandı · {fmtDate.format(a.publishAt)}</Badge> : <Badge>{fmtDate.format(a.publishAt)}</Badge>}
              {a.sendEmail && <Badge tone={a.deliveredAt ? "lime" : "muted"}>{a.deliveredAt ? "E-posta gitti" : "E-posta sırada"}</Badge>}
            </div>
            <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm text-muted">{a.body}</p>
            <p className="mt-2 text-xs font-semibold text-muted">{a.audience.map((r) => ROLE_TR[r]).join(" · ")}</p>
          </article>
        ))}
      </section>
      <Panel title="E-posta durumu" className="lg:col-span-5">
        {!mail.configured && <p role="alert" className="pixel-corners mb-3 bg-danger/10 p-3 text-sm text-danger">E-posta sunucusu (SMTP_URL) tanımlı değil. E-postalar kaybolmaz, tanımlanana kadar sırada bekler.</p>}
        <p className="text-sm"><Badge tone="lime">{mail.sent} gönderildi</Badge> <Badge tone="violet">{mail.pending} sırada</Badge> <Badge tone={mail.failed ? "danger" : "muted"}>{mail.failed} başarısız</Badge></p>
        {mail.errors.length > 0 && <ul className="mt-3 space-y-1 text-xs text-muted">{mail.errors.map((x) => <li key={x.id}>{x.toEmail} · {TPL_TR[x.templateKey] ?? x.templateKey} · {x.attempts}. deneme: {x.lastError}</li>)}</ul>}
        {mail.failed > 0 && <MiniForm action={retryEmailsAction} submit="Başarısızları yeniden gönder" ghost className="mt-3"><input type="hidden" name="eventId" value={e.id} /></MiniForm>}
      </Panel>
      <Panel title="E-posta şablonları" className="lg:col-span-7">
        <ul className="divide-y divide-line">
          {templates.map((t) => (
            <li key={t.key} className="py-2">
              <details>
                <summary className="cursor-pointer text-sm font-semibold">{TPL_TR[t.key] ?? t.key} {t.custom && <Badge tone="violet">Özelleştirildi</Badge>}</summary>
                <MiniForm action={emailTemplateAction} submit="Şablonu kaydet" className="mt-3 space-y-2">
                  <input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="key" value={t.key} />
                  <input name="subject" required defaultValue={t.subject} className={inputCls} aria-label="Konu" />
                  <textarea name="body" required rows={6} defaultValue={t.body} className={inputCls} aria-label="Şablon metni" />
                  <p className="text-xs text-muted">Kullanılabilir alanlar: {t.fields.map((f) => `{{${f}}}`).join(", ")}</p>
                </MiniForm>
                {t.custom && <MiniForm action={resetTemplateAction} submit="Varsayılana dön" ghost confirm="Özel metin silinsin mi?" className="mt-2"><input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="key" value={t.key} /></MiniForm>}
              </details>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/duyurular">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Announcements params={props.params} /></Suspense></main>;
}
