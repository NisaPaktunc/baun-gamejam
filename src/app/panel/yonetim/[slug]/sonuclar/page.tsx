import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { eventForManage } from "@/modules/event/event.service";
import { getResults } from "@/modules/jury/jury.service";
import { eventGames } from "@/modules/jam/game.service";
import { certificateTemplates, eventCertificates } from "@/modules/certificate/certificate.service";
import { MiniForm } from "@/components/mini-form";
import { Badge, Panel, Table, fmtDay, inputCls } from "@/components/ui";
import { certificateTemplateAction, certificatesAction } from "../actions";
import { awardAction, awardCategoryAction, publishAction, revokeAction } from "./actions";

const CERT: Record<string, string> = { PARTICIPANT: "Katılım", AWARD: "Ödül", INSTRUCTOR: "Eğitmen", ASSISTANT_INSTRUCTOR: "Yardımcı eğitmen", JURY: "Jüri" };

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const [res, games, certs, templates] = await Promise.all([getResults(p, e.id), eventGames(p, e.id), eventCertificates(p, e.id), certificateTemplates(p, e.id)]);
  const finals = games.filter((g) => g.finalVersionId);
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Panel title={`Jüri sıralaması ${res.announced ? "· herkese açık" : "· yalnızca yönetim görür"}`} className="lg:col-span-7">
        <p className="mb-3 text-sm text-muted">Ağırlıklı ortalama; eşitlikte ilk kriter, sonra erken teslim kazanır. Sonuçlar “Sonuçlar” aşaması başlayınca otomatik açıklanır.</p>
        <Table head={["#", "Oyun", "Takım", "Jüri", "Puan"]} empty="Henüz gönderilmiş değerlendirme yok."
          rows={res.ranking.map((r) => [<span key="r" className="font-pixel text-lime">{r.rank}</span>, <Link key="g" href={`/oyun/${r.slug}`} className="hover:text-lime">{r.title}</Link>, r.team, r.evaluations, r.score])} />
        {res.publicFavorite && <p className="mt-3 text-sm">Halkın favorisi: <Badge tone="lime">{games.find((g) => g.id === res.publicFavorite!.gameId)?.title ?? "-"} · {res.publicFavorite.votes} oy</Badge></p>}
      </Panel>
      <Panel title="Ödüller" className="lg:col-span-5">
        <ul className="space-y-4">
          {res.awards.map((c) => (
            <li key={c.id}>
              <p className="font-semibold">{c.name}</p>
              <ul className="mt-1 text-sm text-muted">{c.awards.map((a) => <li key={a.id}>#{a.rank} · {a.game.title}</li>)}{!c.awards.length && <li>Henüz atanmadı.</li>}</ul>
              {finals.length > 0 && e.status !== "ARCHIVED" && (
                <MiniForm action={awardAction} submit="Ata" ghost className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="categoryId" value={c.id} />
                  <select name="gameId" className={`${inputCls} w-auto! py-1.5`} aria-label="Oyun">{finals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select>
                  <select name="rank" className={`${inputCls} w-auto! py-1.5`} aria-label="Derece">{[1, 2, 3].map((r) => <option key={r} value={r}>{r}.</option>)}</select>
                </MiniForm>
              )}
            </li>
          ))}
        </ul>
        {e.status !== "ARCHIVED" && (
          <MiniForm action={awardCategoryAction} submit="Kategori ekle" ghost className="mt-4 flex gap-2">
            <input type="hidden" name="eventId" value={e.id} />
            <input name="name" required minLength={2} placeholder="ör. En İyi Ses Tasarımı" className={inputCls} aria-label="Ödül kategorisi" />
          </MiniForm>
        )}
      </Panel>
      <Panel title="Oyunlar ve yayın onayı" className="lg:col-span-12">
        <Table head={["Oyun", "Takım", "Sürüm", "Jüri sürümü", "Yayın"]} empty="Henüz oyun kaydı yok."
          rows={games.map((g) => [<Link key="t" href={`/oyun/${g.slug}`} className="font-semibold hover:text-lime">{g.title}</Link>, g.team.name, g._count.versions,
            g.finalVersionId ? <Badge key="f" tone="lime">Kesin</Badge> : <Badge key="f">Yok</Badge>,
            g.isPublished ? <Badge key="p" tone="lime">Yayında</Badge> : g._count.versions ? <MiniForm key="p" action={publishAction} submit="Onayla ve yayınla" ghost className="flex"><input type="hidden" name="gameId" value={g.id} /></MiniForm> : <span key="p" className="text-muted">Teslim yok</span>])} />
      </Panel>
      <Panel title={`Belgeler · ${certs.length}`} className="lg:col-span-12" actions={e.status !== "ARCHIVED" && (
        <MiniForm action={certificatesAction} submit="Koşulu sağlayanlara belge düzenle" className="flex"><input type="hidden" name="eventId" value={e.id} /></MiniForm>)}>
        <Table head={["Kişi", "Tür", "Seri no", "Tarih", "Durum"]} empty="Henüz belge düzenlenmedi."
          rows={certs.map((c) => [c.user.fullName, `${CERT[c.type]}${c.detail ? ` · ${c.detail}` : ""}`, <Link key="s" href={`/belge-dogrula/${c.serial}`} className="font-mono text-xs hover:text-lime">{c.serial}</Link>, fmtDay.format(c.issuedAt),
            c.revokedAt ? <span key="r"><Badge tone="danger">İptal</Badge><span className="block text-xs text-muted">{c.revokeReason}</span></span> : (
              <details key="r"><summary className="cursor-pointer"><Badge tone="lime">Geçerli</Badge> <span className="text-xs font-semibold text-muted">iptal et</span></summary>
                <MiniForm action={revokeAction} submit="İptal et" ghost confirm="Belge iptal edilsin mi? Doğrulama sayfası geçersiz gösterecek." className="mt-2 flex gap-2">
                  <input type="hidden" name="certificateId" value={c.id} /><input name="reason" required minLength={5} placeholder="Gerekçe" className={`${inputCls} w-48!`} aria-label="Gerekçe" />
                </MiniForm></details>)])} />
      </Panel>
      {e.status !== "ARCHIVED" && (
        <Panel title="Belge metinleri" className="lg:col-span-12">
          <p className="mb-3 text-sm text-muted">Belgeler indirilirken bu metinle üretilir. <code>{"{{event}}"}</code> yerine etkinlik adı yazılır.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {templates.map((t) => (
              <MiniForm key={t.type} action={certificateTemplateAction} submit="Metni kaydet" ghost className="space-y-2">
                <p className="eyebrow">{CERT[t.type]}</p>
                <input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="type" value={t.type} />
                <input name="title" required minLength={3} maxLength={80} defaultValue={t.title} className={inputCls} aria-label={`${CERT[t.type]} belgesi başlığı`} />
                <textarea name="body" required minLength={10} maxLength={500} rows={3} defaultValue={t.body} className={inputCls} aria-label={`${CERT[t.type]} belgesi metni`} />
              </MiniForm>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/sonuclar">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content params={props.params} /></Suspense></main>;
}
