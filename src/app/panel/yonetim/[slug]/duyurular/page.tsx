import { Suspense } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { eventAnnouncements } from "@/modules/announce/announce.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Empty, Panel, ROLE_TR, fmtDate, inputCls } from "@/components/ui";
import { announceAction } from "../actions";

async function Announcements({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const list = await eventAnnouncements(p, e.id);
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
            <p className="mt-2 font-pixel text-[0.6rem] uppercase text-muted">{a.audience.map((r) => ROLE_TR[r]).join(" · ")}</p>
          </article>
        ))}
      </section>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/duyurular">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Announcements params={props.params} /></Suspense></main>;
}
