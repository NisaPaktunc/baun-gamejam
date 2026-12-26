import { Suspense } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { generationHistory, teamBoard } from "@/modules/team/team.service";
import { missingCreativeInputs } from "@/modules/team/creative.service";
import { eventAuditLog } from "@/modules/report/report.service";
import { avatarsFor } from "@/modules/avatar/avatar.service";
import { MiniForm } from "@/components/mini-form";
import { AvatarBadge } from "@/components/pixel-avatar";
import { Badge, Empty, Panel, fmtDate, inputCls } from "@/components/ui";
import { ARCHETYPES, SKILL_LEVELS, type ArchetypeKey, type SkillLevelKey } from "@/modules/team/archetypes";
import { applyTeamsAction, moveMemberAction, previewTeamsAction, removeParticipantAction, workspaceAction } from "../actions";

const CAT: Record<string, string> = { PROGRAMMER: "Yazılımcı", DESIGNER: "Tasarımcı" };

async function Teams({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const [b, history, missing, log] = await Promise.all([teamBoard(p, e.id), generationHistory(p, e.id), missingCreativeInputs(p, e.id), eventAuditLog(p, e.id, { prefix: "team.", take: 30 })]);
  const names = new Map(b.teams.flatMap((x) => x.members.map((m) => [m.userId, m.user.fullName] as const)));
  const avatars = await avatarsFor(b.teams.flatMap((t) => t.members.map((m) => m.userId)));
  const t = e.settings.teams;
  return (
    <div className="space-y-6">
      <Panel title="Uyumlu takım önerisi">
        <p className="mb-3 text-sm text-muted">Ayar: {t.count} takım · takım başına {t.programmersPerTeam} yazılımcı + {t.designersPerTeam} tasarımcı. Öneri önce rolü sağlar (&quot;ikisi de olur&quot; diyenler eksik role geçer), seviyeleri dengeler, sonra katılımcıların seçtiği karakterleri birbirini tamamlayacak şekilde eşleştirir. Son karar sizin: öneriyi uygulayın, yenisini isteyin ya da uyguladıktan sonra üyeleri gerekçeyle taşıyın.</p>
        <MiniForm action={previewTeamsAction} submit="Yeni öneri oluştur" ghost className="flex flex-wrap items-center gap-2"><input type="hidden" name="eventId" value={e.id} /></MiniForm>
      </Panel>

      {b.preview && (
        <Panel title={`Ön izleme · ${fmtDate.format(b.preview.createdAt)}`}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {b.preview.teams.map((members, i) => (
              <li key={i} className="pixel-corners bg-bg-2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-lime">Takım {i + 1}</p>
                  {b.preview!.insights[i] && <Badge tone={b.preview!.insights[i].score >= 70 ? "lime" : b.preview!.insights[i].score >= 40 ? "violet" : "muted"}>Uyum {b.preview!.insights[i].score}</Badge>}
                </div>
                <ul className="mt-2 space-y-1 text-sm">{members.map((m) => (
                  <li key={m.userId}>{m.name} <span className="text-muted">· {CAT[m.category]}{m.level && ` · ${SKILL_LEVELS[m.level as SkillLevelKey].label}`}{m.primary && ` · ${ARCHETYPES[m.primary as ArchetypeKey].title}`}{m.secondary && `/${ARCHETYPES[m.secondary as ArchetypeKey].title}`}</span></li>
                ))}</ul>
                {b.preview!.insights[i] && (
                  <div className="mt-3 border-t border-line pt-2">
                    <p className="eyebrow mb-1">Neden uyumlu?</p>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-muted">{b.preview!.insights[i].reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <MiniForm action={applyTeamsAction} submit="Bu dağılımı uygula" confirm="Mevcut takımlar silinip bu dağılım uygulansın mı?" className="mt-4 flex flex-wrap items-center gap-2">
            <input type="hidden" name="generationId" value={b.preview.id} />
            {b.teams.length > 0 && <input name="reason" required minLength={5} placeholder="Yeniden oluşturma gerekçesi" className={`${inputCls} max-w-sm`} aria-label="Gerekçe" />}
          </MiniForm>
        </Panel>
      )}

      {!b.teams.length ? <Empty>Henüz takım yok. Önce bir ön izleme oluşturup uygula.</Empty> : (
        <>
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {b.teams.map((team) => (
              <li key={team.id} className="surface p-4">
                <div className="flex items-center justify-between"><p className="font-display text-lg font-bold">{team.name}</p><Badge>{team.members.length} kişi</Badge></div>
                <ul className="mt-3 space-y-2">
                  {team.members.map((m) => (
                    <li key={m.userId} className="flex items-center gap-2 text-sm"><AvatarBadge config={avatars[m.userId]} size={32} /> {m.user.fullName} <span className="text-muted">· {CAT[m.category]}</span></li>
                  ))}
                </ul>
                {e.status !== "ARCHIVED" && (
                  <MiniForm action={workspaceAction} submit="Kaydet" ghost className="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3">
                    <input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="teamId" value={team.id} />
                    <label className="min-w-40 flex-1"><span className="eyebrow">Çalışma alanı</span><input name="workspace" minLength={2} maxLength={100} defaultValue={team.workspace ?? ""} placeholder="ör. Lab 2, masa 4" className={inputCls} /></label>
                  </MiniForm>
                )}
              </li>
            ))}
          </ul>
          <Panel title="Gerekçeli üye taşıma">
            <MiniForm action={moveMemberAction} submit="Taşı" className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="eventId" value={e.id} />
              <select name="userId" required className={`${inputCls} w-auto!`} aria-label="Üye">{b.teams.flatMap((x) => x.members.map((m) => <option key={m.userId} value={m.userId}>{m.user.fullName} ({x.name})</option>))}</select>
              <select name="toTeamId" required className={`${inputCls} w-auto!`} aria-label="Hedef takım">{b.teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
              <input name="reason" required minLength={5} placeholder="Gerekçe" className={`${inputCls} max-w-xs`} aria-label="Gerekçe" />
            </MiniForm>
          </Panel>
          <Panel title="Üye ayrılması (yetkiler hemen kaldırılır)">
            <MiniForm action={removeParticipantAction} submit="Etkinlikten ayır" confirm="Üye takımdan ve etkinlikten ayrılsın mı? Takım alanına erişimi kapanır." className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="eventId" value={e.id} />
              <select name="userId" required className={`${inputCls} w-auto!`} aria-label="Ayrılan üye">{b.teams.flatMap((x) => x.members.map((m) => <option key={m.userId} value={m.userId}>{m.user.fullName} ({x.name})</option>))}</select>
              <input name="reason" required minLength={5} placeholder="Ayrılma gerekçesi" className={`${inputCls} max-w-xs`} aria-label="Gerekçe" />
            </MiniForm>
          </Panel>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={`Eksik yaratıcı girdi · ${missing.length}`}>
          {!missing.length ? <p className="text-muted">Tüm katılımcılar yaratıcı girdilerini tamamladı.</p> : (
            <ul className="space-y-1 text-sm">{missing.slice(0, 20).map((m) => <li key={m.userId} className="flex justify-between"><span>{names.get(m.userId) ?? "Takımsız katılımcı"}</span><span className="text-muted">{m.count}/{m.expected}</span></li>)}</ul>
          )}
        </Panel>
        <Panel title="Değişiklik geçmişi">
          <ul className="space-y-2 text-sm">
            {log.map((l) => {
              const meta = (l.meta ?? {}) as { reason?: string; userId?: string };
              return <li key={l.id}><span className="font-semibold">{l.action === "team.move" ? "Üye taşındı" : l.action === "team.member_left" ? "Üye ayrıldı" : l.action === "team.apply" ? "Takımlar uygulandı" : l.action === "team.workspace" ? "Çalışma alanı güncellendi" : l.action}</span> <span className="text-muted">· {l.actor} · {fmtDate.format(l.createdAt)}{meta.reason ? ` · “${meta.reason}”` : ""}</span></li>;
            })}
            {history.map((h) => <li key={h.id}><span className="font-semibold">{h.applied ? "Dağılım uygulandı" : "Ön izleme"}</span> <span className="text-muted">· {fmtDate.format(h.createdAt)}{h.reason ? ` · “${h.reason}”` : ""}</span></li>)}
            {!log.length && !history.length && <li className="text-muted">Henüz kayıt yok.</li>}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/takimlar">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Teams params={props.params} /></Suspense></main>;
}
