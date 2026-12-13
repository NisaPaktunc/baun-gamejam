import { Suspense } from "react";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { teamBoard } from "@/modules/team/team.service";
import { avatarsFor } from "@/modules/avatar/avatar.service";
import { MiniForm } from "@/components/mini-form";
import { AvatarBadge } from "@/components/pixel-avatar";
import { Badge, Empty, Panel, fmtDate, inputCls } from "@/components/ui";
import { applyTeamsAction, moveMemberAction, previewTeamsAction } from "../actions";

const CAT: Record<string, string> = { PROGRAMMER: "Yazılımcı", DESIGNER: "Tasarımcı" };

async function Teams({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const b = await teamBoard(p, e.id);
  const avatars = await avatarsFor(b.teams.flatMap((t) => t.members.map((m) => m.userId)));
  const t = e.settings.teams;
  return (
    <div className="space-y-6">
      <Panel title="Dengeli takım oluşturma">
        <p className="mb-3 text-sm text-muted">Ayar: {t.count} takım · takım başına {t.programmersPerTeam} yazılımcı + {t.designersPerTeam} tasarımcı. Kabul edilen katılımcılar kategori ve sınıf dengesi gözetilerek rastgele dağıtılır.</p>
        <MiniForm action={previewTeamsAction} submit="Yeni ön izleme oluştur" ghost className="flex flex-wrap items-center gap-2"><input type="hidden" name="eventId" value={e.id} /></MiniForm>
      </Panel>

      {b.preview && (
        <Panel title={`Ön izleme · ${fmtDate.format(b.preview.createdAt)}`}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {b.preview.teams.map((members, i) => (
              <li key={i} className="pixel-corners bg-bg-2 p-3">
                <p className="font-pixel text-xs text-lime">Takım {i + 1}</p>
                <ul className="mt-1 text-sm">{members.map((m) => <li key={m.userId}>{m.name} <span className="text-muted">· {CAT[m.category]}</span></li>)}</ul>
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
        </>
      )}
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/takimlar">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Teams params={props.params} /></Suspense></main>;
}
