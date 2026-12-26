import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { listUsers } from "@/modules/users/users.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, PageShell, ROLE_TR, inputCls } from "@/components/ui";
import { activeAction, roleAction } from "./actions";

export const metadata = { title: "Kullanıcılar" };
type SP = { q?: string; sayfa?: string };

async function Users({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUserPage();
  const sp = await searchParams;
  const d = await listUsers(await getPrincipal(), { q: sp.q || undefined, page: sp.sayfa || 1 });
  return (
    <div className="space-y-4">
      <form role="search" className="flex max-w-lg gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Ad veya e-posta" aria-label="Ara" className={inputCls} />
        <button className="btn-primary py-2">Ara</button>
      </form>
      <p className="text-xs font-semibold text-muted">{d.total} kullanıcı · sayfa {d.page}/{d.pages}</p>
      <ul className="space-y-2">
        {d.users.map((u) => (
          <li key={u.id}>
            <details className="surface">
              <summary className="flex cursor-pointer flex-wrap items-center gap-3 p-4 marker:content-none">
                <span className="min-w-48 flex-1"><span className="font-semibold">{u.fullName}</span><span className="block text-xs text-muted">{u.email}</span></span>
                <span className="flex flex-wrap gap-1">{u.roles.map((r, i) => <Badge key={i} tone={r.role === "SYSTEM_ADMIN" ? "lime" : "violet"}>{ROLE_TR[r.role]}{r.event ? ` · ${r.event.name}` : ""}</Badge>)}</span>
                {!u.isActive && <Badge tone="danger">Pasif</Badge>}
                {u.lockedUntil && u.lockedUntil > new Date() && <Badge tone="danger">Kilitli</Badge>}
              </summary>
              <div className="grid gap-4 border-t border-line p-4 md:grid-cols-2">
                <MiniForm action={roleAction} submit="Uygula" className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="userId" value={u.id} />
                  <select name="op" className={`${inputCls} w-auto!`} aria-label="İşlem"><option value="assign">Rol ver</option><option value="revoke">Rol al</option></select>
                  <select name="role" className={`${inputCls} w-auto!`} aria-label="Rol">{Object.entries(ROLE_TR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  <select name="eventId" className={`${inputCls} w-auto!`} aria-label="Etkinlik"><option value="">Genel (etkinlik yok)</option>{d.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
                </MiniForm>
                <MiniForm action={activeAction} submit={u.isActive ? "Hesabı pasifleştir" : "Hesabı etkinleştir"} ghost confirm={u.isActive ? "Hesap pasifleştirilsin ve oturumları kapatılsın mı?" : undefined} className="flex items-center gap-2">
                  <input type="hidden" name="userId" value={u.id} /><input type="hidden" name="active" value={u.isActive ? "0" : "1"} />
                </MiniForm>
              </div>
            </details>
          </li>
        ))}
      </ul>
      <nav className="flex gap-2" aria-label="Sayfalar">
        {d.page > 1 && <Link className="btn-ghost" href={`?${new URLSearchParams({ ...(sp.q && { q: sp.q }), sayfa: String(d.page - 1) })}`}>← Önceki</Link>}
        {d.page < d.pages && <Link className="btn-ghost" href={`?${new URLSearchParams({ ...(sp.q && { q: sp.q }), sayfa: String(d.page + 1) })}`}>Sonraki →</Link>}
      </nav>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/kullanicilar">) {
  return <PageShell wide eyebrow="Sistem yönetimi" title="Kullanıcılar ve roller" actions={<Link href="/panel/fakulteler" className="btn-ghost">Fakülteler ve bölümler</Link>}><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Users searchParams={props.searchParams as Promise<SP>} /></Suspense></PageShell>;
}
