import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { listFaculties } from "@/modules/faculty/faculty.service";
import { MiniForm } from "@/components/mini-form";
import { PageShell, Panel, inputCls } from "@/components/ui";
import { addDepartmentAction, addFacultyAction, removeDepartmentAction, removeFacultyAction } from "./actions";

export const metadata = { title: "Fakülteler ve bölümler" };

async function Content() {
  await requireUserPage();
  const list = await listFaculties(await getPrincipal());
  return (
    <div className="space-y-6">
      <Panel title="Yeni fakülte">
        <MiniForm action={addFacultyAction} submit="Fakülte ekle" className="flex flex-wrap gap-2"><input name="name" required minLength={2} placeholder="ör. Turizm Fakültesi" className={`${inputCls} max-w-md`} aria-label="Fakülte adı" /></MiniForm>
      </Panel>
      <div className="grid gap-6 md:grid-cols-2">
        {list.map((f) => (
          <Panel key={f.id} title={f.name}>
            <ul className="mb-3 divide-y divide-line text-sm">
              {f.departments.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-2 py-1.5"><span className="flex-1">{d.name}</span>
                  {d._count.applications ? <span className="text-xs text-muted">{d._count.applications} başvuru</span> : <MiniForm action={removeDepartmentAction} submit="Sil" ghost confirm={`${d.name} silinsin mi?`}><input type="hidden" name="id" value={d.id} /></MiniForm>}
                </li>
              ))}
              {!f.departments.length && <li className="flex items-center justify-between gap-2 py-1.5 text-muted">Bölüm yok. <MiniForm action={removeFacultyAction} submit="Fakülteyi sil" ghost confirm={`${f.name} silinsin mi?`}><input type="hidden" name="id" value={f.id} /></MiniForm></li>}
            </ul>
            <MiniForm action={addDepartmentAction} submit="Bölüm ekle" ghost className="flex flex-wrap gap-2"><input type="hidden" name="facultyId" value={f.id} /><input name="name" required minLength={2} placeholder="Yeni bölüm" className={`${inputCls} max-w-xs`} aria-label={`${f.name} için yeni bölüm`} /></MiniForm>
          </Panel>
        ))}
      </div>
    </div>
  );
}

export default function Page() {
  return <PageShell wide eyebrow="Sistem yönetimi" title="Fakülteler ve bölümler" actions={<Link href="/panel/kullanicilar" className="btn-ghost">Kullanıcılar</Link>}><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content /></Suspense></PageShell>;
}
