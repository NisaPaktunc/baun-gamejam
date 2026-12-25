import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { eventStaff, schedule } from "@/modules/training/training.service";
import { getResults, juryCriteriaFor, missingEvaluations } from "@/modules/jury/jury.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Empty, Panel, ROLE_TR, Table, fmtDate, inputCls, toTrInput } from "@/components/ui";
import { eventTeam } from "@/modules/users/users.service";
import { inviteStaffAction, juryCriteriaAction, removeStaffAction, sessionAction, updateSessionAction } from "../actions";

type Staff = Awaited<ReturnType<typeof eventStaff>>;
type Session = Awaited<ReturnType<typeof schedule>>[number];

/** Oturum alanları: yeni kayıt ve düzenleme aynı formu kullanır. Süresi onaylanmış oturumda zaman ve görevli değişmez. */
function SessionFields({ staff, value }: { staff: Staff; value?: Session }) {
  return (
    <>
      <input name="title" required minLength={3} defaultValue={value?.title} placeholder="Başlık" className={inputCls} aria-label="Başlık" />
      <input name="location" required minLength={2} defaultValue={value?.location} placeholder="Yer (ör. Mühendislik B-201)" className={inputCls} aria-label="Yer" />
      {value?.approvedAt ? <p className="text-xs text-muted">Süresi onaylandığı için zaman ve görevliler değiştirilemez.</p> : (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <label><span className="eyebrow">Başlangıç</span><input type="datetime-local" name="startsAt" required defaultValue={toTrInput(value?.startsAt)} className={inputCls} /></label>
            <label><span className="eyebrow">Süre (dk)</span><input type="number" name="plannedMinutes" required min={15} max={720} defaultValue={value?.plannedMinutes ?? 120} className={inputCls} /></label>
          </div>
          <fieldset className="space-y-1 text-sm">
            <legend className="eyebrow mb-1">Görevliler</legend>
            {!staff.length && <p className="text-muted">Önce aşağıdaki “Ekip” bölümünden eğitmen ekleyin.</p>}
            {staff.map((x) => {
              const role = x.role === "INSTRUCTOR" ? "INSTRUCTOR" : "ASSISTANT";
              return <label key={`${x.user.id}${role}`} className="flex items-center gap-2"><input type="checkbox" name="staff" value={`${x.user.id}:${role}`} defaultChecked={value?.staff.some((y) => y.userId === x.user.id && y.role === role)} className="accent-lime" />{x.user.fullName} <span className="text-muted">· {role === "INSTRUCTOR" ? "Eğitmen" : "Yardımcı"}</span></label>;
            })}
          </fieldset>
        </>
      )}
      <textarea name="description" rows={2} defaultValue={value?.description ?? ""} placeholder="Açıklama" className={inputCls} aria-label="Açıklama" />
    </>
  );
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const [sessions, staff, criteria, missing, results, team] = await Promise.all([schedule(p, e.id), eventStaff(p, e.id), juryCriteriaFor(p, e.id), missingEvaluations(p, e.id), getResults(p, e.id), eventTeam(p, e.id)]);
  const locked = e.status === "ARCHIVED";
  const rows = [...criteria, ...Array(Math.max(0, 6 - criteria.length)).fill(null)].slice(0, 6);
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Panel title="Yeni eğitim oturumu" className="lg:col-span-5">
        <MiniForm action={sessionAction} submit="Oturumu ekle" className="space-y-3">
          <input type="hidden" name="eventId" value={e.id} />
          <SessionFields staff={staff} />
        </MiniForm>
      </Panel>
      <Panel title="Program" className="lg:col-span-7">
        {!sessions.length ? <Empty>Henüz oturum yok.</Empty> : (
          <ul className="divide-y divide-line">
            {sessions.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1"><span className="font-semibold">{x.title}</span><span className="block text-xs text-muted">{fmtDate.format(x.startsAt)} · {x.location} · {x.plannedMinutes} dk · {x.staff.length} görevli</span></span>
                <Link href={`/panel/egitim/${x.id}`} className="font-pixel text-xs text-lime">Yoklama ▸</Link>
                {!locked && (
                  <details className="w-full">
                    <summary className="cursor-pointer font-pixel text-xs text-lavender">Düzenle</summary>
                    <MiniForm action={updateSessionAction} submit="Oturumu güncelle" className="mt-3 space-y-3 border-l-2 border-line pl-4">
                      <input type="hidden" name="sessionId" value={x.id} />
                      <SessionFields staff={staff} value={x} />
                      <p className="text-xs text-muted">Zaman veya yer değişirse katılımcılara ve eğitmenlere bildirim gider.</p>
                    </MiniForm>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={`Ekip · ${team.length} görev`} className="lg:col-span-12">
        <Table head={["Kişi", "Görev", "Hesap", ""]} empty="Ekip boş."
          rows={team.map((x) => [
            <span key="n"><span className="font-semibold">{x.fullName}</span><span className="block text-xs text-muted">{x.email}</span></span>, ROLE_TR[x.role],
            <Badge key="a" tone={x.activated ? "lime" : "violet"}>{x.activated ? "Etkin" : "Şifre bekleniyor"}</Badge>,
            !locked && <MiniForm key="r" action={removeStaffAction} submit="Çıkar" ghost confirm={`${x.fullName} bu görevden çıkarılsın mı?`}><input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="userId" value={x.id} /><input type="hidden" name="role" value={x.role} /></MiniForm>,
          ])} />
        {!locked && (
          <MiniForm action={inviteStaffAction} submit="Ekibe ekle" className="mt-4 grid gap-2 sm:grid-cols-3">
            <input type="hidden" name="eventId" value={e.id} />
            <input name="fullName" required minLength={3} placeholder="Ad soyad" className={inputCls} aria-label="Ekip üyesinin adı" />
            <input name="email" type="email" required placeholder="E-posta" className={inputCls} aria-label="Ekip üyesinin e-postası" />
            <select name="role" className={inputCls} aria-label="Görev">{["INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY", "ORGANIZER"].map((r) => <option key={r} value={r}>{ROLE_TR[r]}</option>)}</select>
          </MiniForm>
        )}
      </Panel>
      <Panel title="Jüri kriterleri (değerlendirme başlayınca kilitlenir)" className="lg:col-span-7">
        <MiniForm action={juryCriteriaAction} submit="Kriterleri kaydet" className="space-y-2">
          <input type="hidden" name="eventId" value={e.id} />
          <div className="grid grid-cols-[1fr_5rem_4rem_4rem] gap-2 font-pixel text-[0.6rem] uppercase text-muted"><span>Kriter</span><span>Ağırlık</span><span>Min</span><span>Maks</span></div>
          {rows.map((c, i) => (
            <div key={i} className="grid grid-cols-[1fr_5rem_4rem_4rem] gap-2">
              <input name={`n${i}`} defaultValue={c?.name} placeholder={i === 0 ? "ör. Temaya uygunluk" : ""} className={inputCls} aria-label={`Kriter ${i + 1}`} />
              <input name={`w${i}`} type="number" step="0.5" min={0} defaultValue={c?.weight ?? 1} className={inputCls} aria-label="Ağırlık" />
              <input name={`min${i}`} type="number" min={0} defaultValue={c?.minScore ?? 0} className={inputCls} aria-label="Min" />
              <input name={`max${i}`} type="number" max={100} defaultValue={c?.maxScore ?? 10} className={inputCls} aria-label="Maks" />
            </div>
          ))}
        </MiniForm>
      </Panel>
      <Panel title={`Eksik değerlendirmeler · ${missing.length}`} className="lg:col-span-5">
        <Table head={["Jüri", "Oyun"]} empty="Eksik yok." rows={missing.slice(0, 30).map((m) => [m.jury, m.game])} />
      </Panel>
      <Panel title={`Sıralama ${results.announced ? "(açıklandı)" : "(yalnızca yönetim görür)"}`} className="lg:col-span-12">
        <Table head={["#", "Oyun", "Takım", "Değerlendirme", "Puan"]} empty="Henüz gönderilmiş değerlendirme yok."
          rows={results.ranking.map((r) => [<span key="r" className="font-pixel text-lime">{r.rank}</span>, r.title, r.team, r.evaluations, r.score])} />
        {results.publicFavorite && <p className="mt-3 text-sm">Halkın favorisi: <Badge tone="lime">{results.ranking.find((r) => r.gameId === results.publicFavorite!.gameId)?.title ?? "-"} · {results.publicFavorite.votes} oy</Badge></p>}
      </Panel>
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/egitim-juri">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content params={props.params} /></Suspense></main>;
}
