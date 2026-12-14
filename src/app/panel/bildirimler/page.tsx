import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { myNotifications } from "@/modules/notify/notifications";
import { myAnnouncements } from "@/modules/announce/announce.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Empty, PageShell, Panel, fmtDate } from "@/components/ui";
import { readAllAction } from "../profil/actions";

export const metadata = { title: "Bildirimler" };

async function Content() {
  await requireUserPage();
  const p = await getPrincipal();
  const [notes, ann] = await Promise.all([myNotifications(p), myAnnouncements(p)]);
  const unread = notes.filter((n) => !n.readAt);
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Panel title={`Bana özel · ${unread.length} okunmamış`} className="lg:col-span-7" actions={unread.length > 0 && (
        <MiniForm action={readAllAction} submit="Tümünü okundu say" ghost className="flex">{unread.map((n) => <input key={n.id} type="hidden" name="id" value={n.id} />)}</MiniForm>)}>
        {!notes.length ? <Empty>Bildirim yok.</Empty> : (
          <ul className="space-y-2">
            {notes.map((n) => (
              <li key={n.id} className={`pixel-corners border-l-4 bg-bg-2 p-3 ${n.readAt ? "border-line opacity-70" : "border-lime"}`}>
                <div className="flex items-center gap-2"><p className="font-semibold">{n.title}</p>{!n.readAt && <Badge tone="lime">Yeni</Badge>}<span className="ml-auto text-xs text-muted">{fmtDate.format(n.createdAt)}</span></div>
                <p className="text-sm text-muted">{n.body}</p>
                {n.link && n.link.startsWith("/") && <Link href={n.link} className="font-pixel text-xs text-lime">Git ▸</Link>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Duyurular" className="lg:col-span-5">
        {!ann.length ? <Empty>Duyuru yok.</Empty> : (
          <ul className="space-y-2">{ann.map((a) => <li key={a.id} className="pixel-corners bg-bg-2 p-3"><p className="font-semibold">{a.title}</p><p className="text-sm text-muted">{a.body}</p><p className="mt-1 text-xs text-muted">{fmtDate.format(a.publishAt)}</p></li>)}</ul>
        )}
      </Panel>
    </div>
  );
}

export default function Page() {
  return <PageShell wide eyebrow="Gelen kutusu" title="Bildirimler"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content /></Suspense></PageShell>;
}
