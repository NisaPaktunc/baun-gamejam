import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { MiniForm } from "@/components/mini-form";
import { Badge, PageShell, Panel, ROLE_TR, inputCls } from "@/components/ui";
import { activeSessionCount } from "@/modules/auth/session.repo";
import { closeSessionsAction, profileAction } from "./actions";

export const metadata = { title: "Profil" };

async function Content() {
  const u = await requireUserPage();
  const p = await getPrincipal();
  const me = await db.user.findUniqueOrThrow({ where: { id: u.id }, select: { fullName: true, email: true, phone: true, bio: true } });
  const events = await db.event.findMany({ where: { id: { in: p!.roles.map((r) => r.eventId).filter((x): x is string => !!x) } }, select: { id: true, name: true } });
  const sessions = await activeSessionCount(u.id);
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Panel title="Bilgilerim" className="lg:col-span-7">
        <MiniForm action={profileAction} submit="Kaydet" className="space-y-3">
          <label className="block"><span className="eyebrow">Ad soyad</span><input name="fullName" defaultValue={me.fullName} required minLength={3} className={inputCls} /></label>
          <label className="block"><span className="eyebrow">E-posta (değiştirilemez)</span><input value={me.email} readOnly className={`${inputCls} opacity-60`} /></label>
          <label className="block"><span className="eyebrow">Telefon</span><input name="phone" defaultValue={me.phone ?? ""} inputMode="tel" placeholder="05xx xxx xx xx" className={inputCls} /></label>
          <label className="block"><span className="eyebrow">Hakkımda</span><textarea name="bio" defaultValue={me.bio ?? ""} rows={3} maxLength={500} className={inputCls} /></label>
        </MiniForm>
      </Panel>
      <div className="space-y-6 lg:col-span-5">
        <Panel title="Rollerim">
          <ul className="flex flex-wrap gap-2">{p!.roles.map((r, i) => <li key={i}><Badge tone="violet">{ROLE_TR[r.role]}{r.eventId ? ` · ${events.find((e) => e.id === r.eventId)?.name ?? ""}` : " · tüm sistem"}</Badge></li>)}</ul>
        </Panel>
        <Panel title="Güvenlik">
          <p className="mb-3 text-sm text-muted">Şifreler argon2 ile özetlenerek saklanır. Şifre değişince diğer oturumların kapanır.</p>
          <Link href="/sifre-degistir" className="btn-ghost">Şifremi değiştir</Link>
          <p className="mb-2 mt-4 text-sm text-muted">Açık oturum: {sessions}{sessions > 1 ? " (bu cihaz dahil)" : " (yalnızca bu cihaz)"}</p>
          {sessions > 1 && <MiniForm action={closeSessionsAction} submit="Diğer cihazlardan çık" ghost confirm="Bu cihaz dışındaki tüm oturumlar kapatılsın mı?">{null}</MiniForm>}
        </Panel>
        <Panel title="Kişisel veri">
          <p className="text-sm text-muted">Öğrenci numaran, telefonun ve transkriptin yalnızca seçim için yetkili organizatörlere görünür; arşiv ve galeride yayınlanmaz. Takım arkadaşların yalnızca adını ve karakterini görür.</p>
        </Panel>
      </div>
    </div>
  );
}

export default function Page() {
  return <PageShell wide eyebrow="Oyuncu kartı" title="Profil"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content /></Suspense></PageShell>;
}
