/* eslint-disable @next/next/no-img-element -- dosyalar yetki kontrollü API üzerinden gelir */
import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { myActiveTeamId } from "@/modules/team/team.service";
import { getJamInfo, workspace } from "@/modules/jam/jam.service";
import { avatarsFor } from "@/modules/avatar/avatar.service";
import { PixelAvatar } from "@/components/pixel-avatar";
import { JamClock } from "@/components/jam-clock";
import { Badge, Empty, PageShell, Panel, Tabs, fmtDate, inputCls as input } from "@/components/ui";
import { MiniForm } from "@/components/mini-form";
import { devlogAction, finalizeAction, gameAction, moveTaskAction, taskAction, teamProfileAction, ticketAction, versionAction } from "./actions";

export const metadata = { title: "Takım alanı" };

const COLS = [
  { id: "TODO", label: "Yapılacak" },
  { id: "IN_PROGRESS", label: "Sürüyor" },
  { id: "DONE", label: "Bitti" },
] as const;
const TICKET_TR: Record<string, { label: string; tone: "violet" | "lime" | "muted" }> = { OPEN: { label: "Açık", tone: "violet" }, IN_PROGRESS: { label: "İlgileniliyor", tone: "muted" }, RESOLVED: { label: "Çözüldü", tone: "lime" } };

const TABS = [["gorevler", "Görevler"], ["oyun", "Oyun ve teslim"], ["destek", "Günlük ve destek"]] as const;

async function Workspace({ searchParams }: { searchParams: Promise<{ sekme?: string }> }) {
  const wanted = (await searchParams).sekme;
  const sekme = TABS.find(([k]) => k === wanted)?.[0] ?? "gorevler";
  await requireUserPage();
  const p = await getPrincipal();
  const mine = await myActiveTeamId(p);
  if (!mine) return <PageShell eyebrow="Takım alanı" title="Henüz takımın yok"><Empty action={<Link href="/panel" className="btn-ghost">Ana sayfaya dön</Link>}>Takımlar oluşturulduğunda çalışma alanın burada açılacak.</Empty></PageShell>;
  const [t, jam] = await Promise.all([workspace(p, mine.teamId), getJamInfo(p, mine.eventId).catch(() => null)]);
  if (!t) return null;
  const avatars = await avatarsFor(t.members.map((m) => m.userId));
  const nameOf = (uid: string | null) => t.members.find((m) => m.userId === uid)?.user.fullName.split(" ")[0];
  const g = t.game;
  const closed = jam ? new Date() > jam.deadline : false;

  return (
    <PageShell wide eyebrow="Takımın" title={t.name}>
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="dark-island relative overflow-hidden pixel-corners bg-[radial-gradient(circle_at_80%_0%,rgba(196,245,66,0.16),transparent_55%),linear-gradient(135deg,#2a1260,#120c24)] p-6 lg:col-span-7">
          <p className="eyebrow">Jam teması</p>
          <h2 className="mt-1 font-display text-4xl font-bold">{jam?.revealed ? jam.theme : "Gizli"}</h2>
          {jam && !jam.revealed && <p className="text-muted">Tema {fmtDate.format(jam.revealAt)} tarihinde açıklanacak.</p>}
          {jam && <div className="mt-5"><p className="mb-2 text-xs font-semibold text-muted">{closed ? "Teslim süresi doldu" : "Teslime kalan süre"}</p>{!closed && <JamClock to={jam.deadline.toISOString()} />}</div>}
        </section>
        <Panel title="Ekip" className="lg:col-span-5">
          {(t.logoFileId || t.profile) && (
            <div className="mb-4 flex items-center gap-3">
              {t.logoFileId && <img src={`/api/files/${t.logoFileId}`} alt={`${t.name} logosu`} className="pixel-corners h-14 w-14 object-cover" />}
              {t.profile && <p className="whitespace-pre-line text-sm text-muted">{t.profile}</p>}
            </div>
          )}
          <ul className="flex flex-wrap items-end gap-5">
            {t.members.map((m) => (
              <li key={m.userId} className="flex flex-col items-center">
                <PixelAvatar config={avatars[m.userId]} className="h-28 w-[4.7rem]" title={nameOf(m.userId)} />
                <span className="mt-1 text-sm">{nameOf(m.userId)}</span>
                <span className="text-xs font-semibold text-muted">{m.category === "PROGRAMMER" ? "Yazılımcı" : "Tasarımcı"}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-line pt-3 text-sm">
            <p><span className="font-semibold">Çalışma alanı:</span> {t.workspace ?? <span className="text-muted">henüz ayrılmadı</span>}</p>
            {t.equipment.length > 0 && <p className="mt-1"><span className="font-semibold">Ekipman:</span> {t.equipment.map((x) => `${x.quantity} × ${x.name}${x.location ? ` (${x.location})` : ""}`).join(", ")}</p>}
          </div>
          <details className="mt-4 border-t border-line pt-3">
            <summary className="cursor-pointer text-xs font-semibold text-lavender">Takım profilini düzenle</summary>
            <MiniForm action={teamProfileAction} submit="Profili kaydet" className="mt-3 space-y-2">
              <input type="hidden" name="teamId" value={t.id} />
              <input name="name" required minLength={2} maxLength={60} defaultValue={t.name} className={input} aria-label="Takım adı" />
              <textarea name="profile" rows={2} maxLength={1000} defaultValue={t.profile ?? ""} placeholder="Takımı kısaca tanıtın" className={input} aria-label="Takım tanıtımı" />
              <input name="repoUrl" type="url" defaultValue={t.repoUrl ?? ""} placeholder="https://github.com/…" className={input} aria-label="Takım GitHub deposu" />
              <label className="block"><span className="eyebrow">Logo</span><input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className={input} /></label>
            </MiniForm>
          </details>
        </Panel>

        <div className="lg:col-span-12"><Tabs label="Takım bölümleri" active={sekme} items={TABS.map(([id, label]) => ({ id, label, href: `/panel/takim?sekme=${id}` }))} /></div>

        {sekme === "gorevler" && <>
        <Panel title="Görev panosu" className="lg:col-span-12">
          <div className="grid gap-4 md:grid-cols-3">
            {COLS.map((c) => (
              <div key={c.id} className="pixel-corners bg-bg-2/70 p-3">
                <p className="mb-3 text-xs font-semibold text-muted">{c.label} · {t.tasks.filter((x) => x.status === c.id).length}</p>
                <ul className="space-y-2">
                  {t.tasks.filter((x) => x.status === c.id).map((x) => (
                    <li key={x.id} className="pixel-corners bg-panel p-3">
                      <p className={x.status === "DONE" ? "text-muted line-through" : ""}>{x.title}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {x.assigneeId && <Badge tone="violet">{nameOf(x.assigneeId)}</Badge>}
                        {COLS.filter((o) => o.id !== x.status).map((o) => (
                          <form key={o.id} action={moveTaskAction}>
                            <input type="hidden" name="teamId" value={t.id} /><input type="hidden" name="taskId" value={x.id} /><input type="hidden" name="status" value={o.id} />
                            <button className="text-xs font-semibold text-muted hover:text-lime">→ {o.label}</button>
                          </form>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <MiniForm action={taskAction} submit="Görev ekle" className="mt-4 flex flex-wrap items-center gap-2">
            <input type="hidden" name="teamId" value={t.id} />
            <input name="title" required minLength={2} maxLength={200} placeholder="Yeni görev…" className={`${input} min-w-48 flex-1`} aria-label="Görev başlığı" />
            <select name="assigneeId" className={`${input} w-auto!`} aria-label="Atanan kişi">
              <option value="">Atanmamış</option>
              {t.members.map((m) => <option key={m.userId} value={m.userId}>{nameOf(m.userId)}</option>)}
            </select>
          </MiniForm>
        </Panel>
        </>}

        {sekme === "oyun" && <>
        <Panel title="Oyun kaydı" className="lg:col-span-7">
          <MiniForm action={gameAction} submit={g ? "Oyunu güncelle" : "Oyunu oluştur"} className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="teamId" value={t.id} />
            {g?.coverFileId && <input type="hidden" name="existingCoverId" value={g.coverFileId} />}
            <label className="md:col-span-2"><span className="eyebrow">Oyun adı</span><input name="title" required defaultValue={g?.title} className={input} /></label>
            <label><span className="eyebrow">Tür</span><input name="genre" required defaultValue={g?.genre} placeholder="Platform, bulmaca…" className={input} /></label>
            <label><span className="eyebrow">Motor</span><input name="engine" required defaultValue={g?.engine} placeholder="Unity, Godot…" className={input} /></label>
            <label className="md:col-span-2"><span className="eyebrow">Açıklama</span><textarea name="description" required minLength={10} rows={4} defaultValue={g?.description} className={input} /></label>
            <label className="md:col-span-2"><span className="eyebrow">Nasıl oynanır</span><textarea name="playInstructions" rows={2} defaultValue={g?.playInstructions ?? ""} className={input} /></label>
            <label><span className="eyebrow">Teknolojiler</span><input name="technologies" defaultValue={g?.technologies ?? ""} className={input} /></label>
            <label><span className="eyebrow">Kapak görseli</span><input name="cover" type="file" accept="image/png,image/jpeg,image/webp" className={input} /></label>
            <label><span className="eyebrow">GitHub deposu</span><input name="repoUrl" type="url" defaultValue={g?.repoUrl ?? ""} className={input} /></label>
            <label><span className="eyebrow">Tanıtım videosu</span><input name="videoUrl" type="url" defaultValue={g?.videoUrl ?? ""} className={input} /></label>
            <label className="md:col-span-2"><span className="eyebrow">İndirme bağlantısı</span><input name="downloadUrl" type="url" defaultValue={g?.downloadUrl ?? ""} className={input} /><span className="text-xs text-muted">{Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB)} MB üstündeki oyunlar için itch.io veya Drive bağlantısı ekleyin.</span></label>
            <label className="md:col-span-2"><span className="eyebrow">Ekran görüntüleri (en fazla 10)</span><input name="screenshots" type="file" multiple accept="image/png,image/jpeg,image/webp" className={input} /></label>
            {!!g?.screenshots.length && (
              <fieldset className="md:col-span-2"><legend className="mb-1 text-xs text-muted">Kaldırmak istediğinizin işaretini kaldırın</legend>
                <div className="flex flex-wrap gap-3">{g.screenshots.map((x, i) => (
                  <label key={x.fileId} className="flex items-center gap-1.5"><input type="checkbox" name="keepShot" value={x.fileId} defaultChecked className="accent-lime" /><img src={`/api/files/${x.fileId}`} alt={`Ekran görüntüsü ${i + 1}`} className="h-12 w-20 object-cover" /></label>
                ))}</div>
              </fieldset>
            )}
            <fieldset className="grid gap-2 sm:grid-cols-2 md:col-span-2"><legend className="eyebrow mb-1">Emeği geçenler (oyun sayfasında görünür)</legend>
              {t.members.map((m) => <label key={m.userId} className="text-sm">{m.user.fullName}<input name={`credit.${m.userId}`} maxLength={60} defaultValue={g?.credits.find((x) => x.userId === m.userId)?.role ?? ""} placeholder="ör. Seviye tasarımı" className={input} /></label>)}
            </fieldset>
          </MiniForm>
        </Panel>

        <Panel title="Sürümler" className="lg:col-span-5">
          {g ? (
            <>
              <ul className="mb-4 space-y-2">
                {g.versions.map((v) => (
                  <li key={v.id} className="pixel-corners flex items-center gap-3 bg-bg-2 p-3">
                    <span className="font-pixel text-lg text-lime">v{v.version}</span>
                    <span className="text-sm text-muted">{fmtDate.format(v.submittedAt)}{v.isHtml5 && " · HTML5"}</span>
                    {g.finalVersionId === v.id ? <span className="ml-auto"><Badge tone="lime">Jüri sürümü</Badge></span> : !closed && (
                      <MiniForm action={finalizeAction} submit="Jüriye sun" ghost className="ml-auto">
                        <input type="hidden" name="gameId" value={g.id} /><input type="hidden" name="versionId" value={v.id} />
                      </MiniForm>
                    )}
                  </li>
                ))}
                {!g.versions.length && <li className="text-muted">Henüz sürüm yok.</li>}
              </ul>
              {!closed && (
                <MiniForm action={versionAction} submit="Sürüm yükle" className="space-y-3">
                  <input type="hidden" name="gameId" value={g.id} />
                  <label className="block"><span className="eyebrow">Oyun paketi (.zip)</span><input name="build" type="file" accept=".zip,application/zip" className={input} /></label>
                  <label className="flex items-center gap-2 text-sm"><input name="isHtml5" type="checkbox" className="accent-lime" /> HTML5 (tarayıcıda oynanabilir)</label>
                  <label className="block"><span className="eyebrow">Sürüm notu</span><input name="notes" maxLength={2000} className={input} /></label>
                </MiniForm>
              )}
            </>
          ) : <Empty>Önce oyun kaydını oluştur.</Empty>}
        </Panel>
        </>}

        {sekme === "destek" && <>
        <Panel title="Geliştirme günlüğü" className="lg:col-span-7">
          <MiniForm action={devlogAction} submit="Paylaş" className="mb-4 flex flex-wrap gap-2">
            <input type="hidden" name="teamId" value={t.id} />
            <textarea name="body" required minLength={3} maxLength={5000} rows={2} placeholder="Bugün ne yaptınız?" className={`${input} flex-1`} aria-label="Devlog" />
          </MiniForm>
          <ul className="space-y-3">
            {t.devlogs.map((d) => (
              <li key={d.id} className="border-l-2 border-violet pl-3">
                <p className="text-xs font-semibold text-muted">{nameOf(d.authorId) ?? "Takım"} · {fmtDate.format(d.createdAt)}</p>
                <p className="whitespace-pre-line">{d.body}</p>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Destek talepleri" className="lg:col-span-5">
          <MiniForm action={ticketAction} submit="Mentor çağır" className="mb-4 flex flex-wrap gap-2">
            <input type="hidden" name="teamId" value={t.id} />
            <input name="body" required minLength={5} maxLength={2000} placeholder="Nerede takıldınız?" className={`${input} flex-1`} aria-label="Destek talebi" />
          </MiniForm>
          <ul className="space-y-2">
            {t.tickets.map((k) => (
              <li key={k.id} className="pixel-corners flex items-start gap-3 bg-bg-2 p-3">
                <p className="flex-1 text-sm">{k.body}</p>
                <Badge tone={TICKET_TR[k.status]?.tone}>{TICKET_TR[k.status]?.label}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
        </>}
      </div>
    </PageShell>
  );
}

export default function Page(props: PageProps<"/panel/takim">) {
  return <Suspense fallback={<p className="p-10 font-pixel text-muted">Takım alanı yükleniyor…</p>}><Workspace searchParams={props.searchParams as Promise<{ sekme?: string }>} /></Suspense>;
}
