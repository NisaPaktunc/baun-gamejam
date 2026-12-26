import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { listApplications, reviewContext } from "@/modules/application/application.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Empty, Panel, STATUS_TR, inputCls } from "@/components/ui";
import { githubAction, decideAction, finalizeAction, scoreAction } from "../actions";

type SP = { durum?: string; kategori?: string; sinif?: string; q?: string; sirala?: string; sayfa?: string };

async function Applications({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SP> }) {
  const p = await getPrincipal();
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const e = await eventForManage(p, slug);
  const list = await listApplications(p, {
    eventId: e.id, status: sp.durum || undefined, category: sp.kategori || undefined, grade: sp.sinif || undefined, q: sp.q || undefined,
    sort: sp.sirala === "puan" ? "finalScore" : sp.sirala === "gno" ? "gpa" : "submittedAt", page: sp.sayfa || 1, pageSize: 20,
  });
  const rc = await reviewContext(p, e.id, list.items.map((i) => i.id));
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));
  const qs = (patch: Partial<SP>) => `?${new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][])}`;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <form className="flex flex-wrap gap-2" role="search">
          <input name="q" defaultValue={sp.q} placeholder="Ad veya öğrenci no" aria-label="Ara" className={`${inputCls} w-56!`} />
          <select name="durum" defaultValue={sp.durum ?? ""} aria-label="Durum" className={`${inputCls} w-auto!`}>
            <option value="">Tüm durumlar</option>{Object.entries(STATUS_TR).filter(([k]) => ["SUBMITTED", "UNDER_REVIEW", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"].includes(k)).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select name="kategori" defaultValue={sp.kategori ?? ""} aria-label="Kategori" className={`${inputCls} w-auto!`}>
            <option value="">Tüm kategoriler</option><option value="PROGRAMMER">Yazılımcı</option><option value="DESIGNER">Tasarımcı</option>
          </select>
          <select name="sinif" defaultValue={sp.sinif ?? ""} aria-label="Sınıf" className={`${inputCls} w-auto!`}>
            <option value="">Tüm sınıflar</option>{[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>{g}. sınıf</option>)}
          </select>
          <select name="sirala" defaultValue={sp.sirala ?? ""} aria-label="Sırala" className={`${inputCls} w-auto!`}>
            <option value="">Yeni gelen</option><option value="puan">Puan</option><option value="gno">GNO</option>
          </select>
          <button className="btn-primary py-2">Filtrele</button>
        </form>
        <MiniForm action={finalizeAction} submit="Kontenjana göre seçimi kesinleştir" confirm="Puan sırasına göre asil/yedek listesi oluşturulsun mu?" className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="eventId" value={e.id} />
        </MiniForm>
      </div>

      <p className="text-xs font-semibold text-muted">{list.total} başvuru · sayfa {list.page}/{pages}</p>
      {!list.items.length ? <Empty>Bu filtreye uyan başvuru yok.</Empty> : (
        <ul className="space-y-2">
          {list.items.map((a) => (
            <li key={a.id}>
              <details className="surface group">
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 p-4 marker:content-none">
                  <span className="min-w-48 flex-1">
                    <span className="font-semibold">{a.fullName}</span> <span className="text-sm text-muted">· {a.studentNo}</span>
                    <span className="block text-xs text-muted">{a.department.faculty.name} · {a.department.name}</span>
                  </span>
                  <span className="text-sm">{a.grade}. sınıf · GNO {Number(a.gpa).toFixed(2)}</span>
                  <Badge tone="violet">{a.category === "PROGRAMMER" ? "Yazılımcı" : "Tasarımcı"}</Badge>
                  {a.previouslyRejected && <Badge tone="lime">Önceki ret önceliği</Badge>}
                  <span className="font-pixel text-sm">{a.finalScore != null ? Number(a.finalScore).toFixed(1) : "–"}</span>
                  <Badge tone={STATUS_TR[a.status]?.tone}>{STATUS_TR[a.status]?.label}{a.isReserve ? " · yedek" : ""}</Badge>
                </summary>
                <div className="grid gap-6 border-t border-line p-4 lg:grid-cols-3">
                  <div className="space-y-2 text-sm">
                    <a href={`/api/files/${a.transcriptFileId}`} className="text-lime hover:underline" target="_blank">Transkripti aç ↗</a>
                    {a.githubUrl && <p><a href={a.githubUrl} className="text-lime hover:underline" target="_blank" rel="noopener noreferrer nofollow">GitHub ↗</a></p>}
                    {a.portfolioUrl && <p><a href={a.portfolioUrl} className="text-lime hover:underline" target="_blank" rel="noopener noreferrer nofollow">Portfolyo ↗</a></p>}
                    {a.githubUrl && (() => {
                      const g = a.githubSnapshot as null | { publicRepos: number; followers: number; stars: number; topLanguages: string[]; fetchedAt: string };
                      return (
                        <div className="pixel-corners bg-bg-2 p-2 text-xs">
                          {g ? <p>{g.publicRepos} repo · {g.stars} yıldız · {g.followers} takipçi<br /><span className="text-muted">{g.topLanguages.join(", ") || "dil yok"} · {new Date(g.fetchedAt).toLocaleDateString("tr-TR")}</span></p> : <p className="text-muted">GitHub özeti yok.</p>}
                          <MiniForm action={githubAction} submit="GitHub'dan çek" ghost className="mt-1 flex flex-col"><input type="hidden" name="applicationId" value={a.id} /></MiniForm>
                        </div>
                      );
                    })()}
                    {a.skillLevel && <p className="text-muted">Seviye: {a.skillLevel === "BEGINNER" ? "Başlangıç" : a.skillLevel === "INTERMEDIATE" ? "Orta" : "İleri"}{a.flexibleRole ? " · rol esnek" : ""}</p>}
                    {a.technologies && <p><span className="text-muted">Teknolojiler:</span> {a.technologies}</p>}
                    {a.experience && <p><span className="text-muted">Deneyim:</span> {a.experience}</p>}
                    {a.motivation && <p><span className="text-muted">Motivasyon:</span> {a.motivation}</p>}
                    {a.extra && typeof a.extra === "object" && Object.entries(a.extra as Record<string, string>).map(([k, v]) => <p key={k}><span className="text-muted">{k}:</span> {String(v)}</p>)}
                  </div>
                  {rc.criteria.length > 0 && ["SUBMITTED", "UNDER_REVIEW"].includes(a.status) && (
                    <MiniForm action={scoreAction} submit="Puanı kaydet" className="space-y-2">
                      <p className="eyebrow">Senin puanın</p>
                      <input type="hidden" name="applicationId" value={a.id} />
                      {rc.criteria.map((c) => (
                        <label key={c.id} className="flex items-center gap-2 text-sm"><span className="flex-1">{c.name} <span className="text-muted">(/{c.maxScore}, ağırlık {c.weight})</span></span>
                          <input type="number" name={`c.${c.id}`} min={0} max={c.maxScore} step="0.5" defaultValue={rc.myScores[a.id]?.[c.id]} className={`${inputCls} w-24!`} /></label>
                      ))}
                      <textarea name="note" rows={2} maxLength={2000} placeholder="Notun (yalnızca sen görürsün)" defaultValue={rc.myNotes[a.id] ?? ""} className={inputCls} aria-label="Not" />
                    </MiniForm>
                  )}
                  <MiniForm action={decideAction} submit="Kararı kaydet" className="space-y-2">
                    <p className="eyebrow">Manuel karar</p>
                    <input type="hidden" name="applicationId" value={a.id} />
                    <select name="decision" required className={inputCls} aria-label="Karar"><option value="ACCEPTED">Kabul</option><option value="WAITLISTED">Yedek</option><option value="REJECTED">Ret</option></select>
                    <textarea name="reason" required minLength={5} rows={2} placeholder="Gerekçe (zorunlu, kayda geçer)" className={inputCls} aria-label="Gerekçe" />
                  </MiniForm>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav className="flex gap-2" aria-label="Sayfalar">
          {list.page > 1 && <Link className="btn-ghost" href={qs({ sayfa: String(list.page - 1) })}>← Önceki</Link>}
          {list.page < pages && <Link className="btn-ghost" href={qs({ sayfa: String(list.page + 1) })}>Sonraki →</Link>}
        </nav>
      )}
      {!rc.criteria.length && <Panel><p className="text-sm text-muted">Bu etkinlik için seçim kriteri tanımlı değil; puanlama için önce kriter ekleyin.</p></Panel>}
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/basvurular">) {
  return (
    <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8">
      <Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Applications params={props.params} searchParams={props.searchParams as Promise<SP>} /></Suspense>
    </main>
  );
}
