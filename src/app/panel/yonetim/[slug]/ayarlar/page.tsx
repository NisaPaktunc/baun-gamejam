import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal } from "@/lib/auth/current";
import { eventConfig, eventForManage } from "@/modules/event/event.service";
import { MiniForm } from "@/components/mini-form";
import { Fold } from "@/components/fold";
import { Badge, Empty, Panel, Tabs, fmtDate, inputCls } from "@/components/ui";
import {
  activateThemeAction, criteriaAction, eventInfoAction, faqAction, formFieldAction, removeFaqAction, removeFormFieldAction,
  removeSponsorAction, settingsAction, sponsorAction, themeVersionAction,
} from "./actions";

const FONTS = ["Inter", "Poppins", "Space Grotesk", "Nunito", "Merriweather", "JetBrains Mono"];
const SECTIONS: [string, string][] = [["hero", "Kapak"], ["countdown", "Geri sayım"], ["about", "Hakkında"], ["schedule", "Takvim"], ["instructors", "Eğitmenler"], ["organizers", "Organizatörler"], ["sponsors", "Sponsorlar"], ["faq", "SSS"], ["games", "Oyunlar"], ["gallery", "Galeri"]];
const FIELD_TR: Record<string, string> = { TEXT: "Kısa metin", TEXTAREA: "Uzun metin", NUMBER: "Sayı", URL: "Bağlantı", SELECT: "Seçim", FILE: "Dosya" };

function Num({ name, label, value, min = 0, max, step }: { name: string; label: string; value: number; min?: number; max?: number; step?: string }) {
  return <label className="block"><span className="eyebrow">{label}</span><input type="number" name={name} defaultValue={value} min={min} max={max} step={step} required className={inputCls} /></label>;
}

const PARTS = [["bilgiler", "Etkinlik bilgileri"], ["kurallar", "Kurallar"], ["basvuru", "Başvuru formu ve puanlama"], ["gorunum", "Görünüm"], ["sayfa", "Sorular ve sponsorlar"]] as const;

async function Content({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ bolum?: string }> }) {
  const wanted = (await searchParams).bolum;
  const bolum = PARTS.find(([k]) => k === wanted)?.[0] ?? "bilgiler";
  const p = await getPrincipal();
  const e = await eventForManage(p, (await params).slug);
  const c = await eventConfig(p, e.id);
  const s = e.settings;
  const locked = e.status === "ARCHIVED";
  const creative = (k: string) => s.creativeInputs.find((x) => x.kind === k)?.count ?? 0;
  const active = c.themes.find((t) => t.isActive);
  const activeLayout = (active?.layout ?? { sections: SECTIONS.map(([k]) => k), heroStyle: "centered" }) as { sections: string[]; heroStyle: string };
  const crit = [...c.criteria, ...Array(Math.max(0, 6 - c.criteria.length)).fill(null)].slice(0, 6);
  const hidden = <input type="hidden" name="eventId" value={e.id} />;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {locked && <p className="pixel-corners bg-bg-2 p-3 text-sm text-muted lg:col-span-12">Bu etkinlik arşivlendi; ayarlar ve tema geçmişi korunur, değiştirilemez.</p>}

      <div className="lg:col-span-12"><Tabs label="Ayar bölümleri" active={bolum} items={PARTS.map(([id, label]) => ({ id, label, href: `/panel/yonetim/${e.slug}/ayarlar?bolum=${id}` }))} /></div>

      {bolum === "bilgiler" && <>
      <Panel title="Etkinlik bilgileri" className="lg:col-span-8">
        <MiniForm action={eventInfoAction} submit="Bilgileri kaydet" className="space-y-3">
          {hidden}
          <label className="block"><span className="eyebrow">Ad</span><input name="name" defaultValue={c.event.name} required minLength={3} className={inputCls} /></label>
          <label className="block"><span className="eyebrow">Açıklama</span><textarea name="description" defaultValue={c.event.description} rows={3} required className={inputCls} /></label>
          <label className="block"><span className="eyebrow">Yer</span><input name="location" defaultValue={c.event.location ?? ""} placeholder="Yer" className={inputCls} /></label>
          <label className="block"><span className="eyebrow">İletişim</span><input name="contact" defaultValue={c.event.contact ?? ""} placeholder="İletişim" className={inputCls} /></label>
          <label className="block"><span className="eyebrow">Kurallar</span><textarea name="rules" defaultValue={c.event.rules ?? ""} rows={3} placeholder="Kurallar" className={inputCls} /></label>
        </MiniForm>
      </Panel>
      </>}
      {bolum === "kurallar" && <>
      <Panel title="Kurallar" className="lg:col-span-8">
        <MiniForm action={settingsAction} submit="Ayarları kaydet" className="space-y-3">
          {hidden}
          <Fold title="Kaç kişi alınacak?" open><div className="grid gap-3 sm:grid-cols-2">
            <Num name="quotas.programmer" label="Yazılımcı" value={s.quotas.programmer} /><Num name="quotas.designer" label="Tasarımcı" value={s.quotas.designer} />
          </div></Fold>
          <Fold title="Takımlar"><div className="grid gap-3 sm:grid-cols-3">
            <Num name="teams.count" label="Takım sayısı" value={s.teams.count} min={1} /><Num name="teams.programmersPerTeam" label="Yazılımcı / takım" value={s.teams.programmersPerTeam} /><Num name="teams.designersPerTeam" label="Tasarımcı / takım" value={s.teams.designersPerTeam} />
          </div></Fold>
          <Fold title="Başvuru koşulları"><div className="grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2"><span className="eyebrow">İzinli e-posta alan adları</span><input name="application.allowedEmailDomains" defaultValue={s.application.allowedEmailDomains.join(", ")} required className={inputCls} /></label>
            <Num name="application.transcriptMaxMb" label="Transkript üst sınırı (MB)" value={s.application.transcriptMaxMb} min={1} max={10} />
            <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="application.allowUpdateUntilDeadline" defaultChecked={s.application.allowUpdateUntilDeadline} className="accent-lime" /> Son tarihe kadar güncellenebilir</label>
          </div></Fold>
          <Fold title="Seçimde öncelik"><div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3"><span className="eyebrow">Öncelikli sınıflar</span>
              <div className="mt-1 flex flex-wrap gap-3">{[1, 2, 3, 4, 5, 6].map((g) => <label key={g} className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="selection.priorityGrades" value={g} defaultChecked={s.selection.priorityGrades.includes(g)} className="accent-lime" />{g}. sınıf</label>)}</div>
            </div>
            <Num name="selection.gradePriorityBonus" label="Sınıf bonusu" value={s.selection.gradePriorityBonus} step="0.5" /><Num name="selection.previouslyRejectedBonus" label="Önceki ret bonusu" value={s.selection.previouslyRejectedBonus} step="0.5" /><Num name="selection.invitationDays" label="Davet süresi (gün)" value={s.selection.invitationDays} min={1} />
          </div></Fold>
          <Fold title="Yoklama"><div className="grid gap-3 sm:grid-cols-2">
            <Num name="attendance.minRatePercent" label="Devam eşiği %" value={s.attendance.minRatePercent} max={100} /><Num name="attendance.warnBelowPercent" label="Uyarı eşiği %" value={s.attendance.warnBelowPercent} max={100} />
            <Num name="attendance.qrValiditySeconds" label="QR geçerlilik (sn)" value={s.attendance.qrValiditySeconds} min={15} max={3600} /><Num name="attendance.lateAfterMinutes" label="Geç sayılma (dk)" value={s.attendance.lateAfterMinutes} />
          </div></Fold>
          <Fold title="Yaratıcı girdiler"><div className="grid gap-3 sm:grid-cols-3">
            <Num name="creative.concept" label="Kavram" value={creative("concept")} max={10} /><Num name="creative.color" label="Renk" value={creative("color")} max={10} /><Num name="creative.sentence" label="Cümle" value={creative("sentence")} max={10} />
          </div></Fold>
          <Fold title="Sertifika koşulları"><div className="grid gap-3 sm:grid-cols-2">
            <Num name="certificates.participantMinAttendancePercent" label="Asgari devam %" value={s.certificates.participantMinAttendancePercent} max={100} />
            <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="certificates.requireSubmission" defaultChecked={s.certificates.requireSubmission} className="accent-lime" /> Oyun teslimi şart</label>
          </div></Fold>
          <Fold title="Hatırlatmalar"><div className="grid gap-3 sm:grid-cols-2">
            <p className="text-sm text-muted sm:col-span-2">Son tarihten kaç saat önce bildirim ve e-posta gitsin? 0 yazarsan o hatırlatma kapanır.</p>
            <Num name="reminders.applicationHours" label="Başvuru son tarihi" value={s.reminders.applicationHours} max={168} /><Num name="reminders.invitationHours" label="Katılım onayı" value={s.reminders.invitationHours} max={168} />
            <Num name="reminders.trainingHours" label="Eğitim başlangıcı" value={s.reminders.trainingHours} max={168} /><Num name="reminders.submissionHours" label="Oyun teslimi" value={s.reminders.submissionHours} max={168} />
            <Num name="reminders.juryHours" label="Jüri değerlendirmesi" value={s.reminders.juryHours} max={168} />
          </div></Fold>
        </MiniForm>
      </Panel>
      </>}
      {bolum === "basvuru" && <>
      <Panel className="lg:col-span-6" title={`Başvuru puanlama kriterleri ${c.criteriaLocked ? "· kilitli" : ""}`}>
        {c.criteriaLocked ? (
          <ul className="space-y-1 text-sm">{c.criteria.map((x) => <li key={x.name} className="flex justify-between"><span>{x.name}</span><span className="text-muted">ağırlık {x.weight} · en çok {x.maxScore}</span></li>)}
            <li className="pt-2 text-xs text-muted">Puanlama başladığı için kriterler korunuyor.</li></ul>
        ) : (
          <MiniForm action={criteriaAction} submit="Kriterleri kaydet" className="space-y-2">
            {hidden}
            <div className="grid grid-cols-[1fr_4.5rem_4.5rem] gap-2 text-xs font-semibold text-muted"><span>Kriter</span><span>Ağırlık</span><span>Maks</span></div>
            {crit.map((x, i) => (
              <div key={i} className="grid grid-cols-[1fr_4.5rem_4.5rem] gap-2">
                <input name={`n${i}`} defaultValue={x?.name} className={inputCls} aria-label={`Kriter ${i + 1}`} />
                <input name={`w${i}`} type="number" step="0.5" min={0} defaultValue={x?.weight ?? 10} className={inputCls} aria-label="Ağırlık" />
                <input name={`m${i}`} type="number" min={1} max={100} defaultValue={x?.maxScore ?? 10} className={inputCls} aria-label="Maks" />
              </div>
            ))}
          </MiniForm>
        )}
      </Panel>
      <Panel title="Başvuru formuna soru ekle" className="lg:col-span-6">
        <ul className="mb-4 space-y-2">
          {c.formFields.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-0 flex-1"><span className="font-semibold">{f.label}</span> <span className="text-muted">· {FIELD_TR[f.type]}{f.required ? " · zorunlu" : ""}{Array.isArray(f.options) ? ` · ${(f.options as string[]).join(" / ")}` : ""}</span></span>
              {!locked && <MiniForm action={removeFormFieldAction} submit="Kaldır" ghost confirm="Alan kaldırılsın mı?" className="flex"><input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="id" value={f.id} /></MiniForm>}
            </li>
          ))}
          {!c.formFields.length && <li className="text-sm text-muted">Standart alanlara ek alan yok.</li>}
        </ul>
        {!locked && (
          <MiniForm action={formFieldAction} submit="Alan ekle" className="grid gap-2 sm:grid-cols-2">
            {hidden}
            <input name="label" required placeholder="Soru (ör. Favori oyun türün)" className={`${inputCls} sm:col-span-2`} aria-label="Soru" />
            <input name="key" required placeholder="anahtar (ör. favori_tur)" className={inputCls} aria-label="Anahtar" />
            <select name="type" className={inputCls} aria-label="Tür">{Object.entries(FIELD_TR).filter(([k]) => k !== "FILE").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input name="options" placeholder="Seçenekler (virgülle, yalnızca seçim için)" className={`${inputCls} sm:col-span-2`} aria-label="Seçenekler" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="required" className="accent-lime" /> Zorunlu</label>
          </MiniForm>
        )}
      </Panel>
      </>}
      {bolum === "gorunum" && <>
      <Panel title="Görünüm" className="lg:col-span-7">
        <p className="mb-4 text-sm text-muted">Her kayıt yeni bir sürüm oluşturur; eski sürümler silinmez ve istediğin zaman geri alınabilir.</p>
        <MiniForm action={themeVersionAction} submit="Yeni tema sürümü oluştur" className="space-y-3">
          {hidden}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block"><span className="eyebrow">Ana renk</span><input type="color" name="primaryColor" defaultValue={active?.primaryColor ?? "#7c3aed"} className="h-11 w-full cursor-pointer bg-bg-2" /></label>
            <label className="block"><span className="eyebrow">İkincil renk</span><input type="color" name="secondaryColor" defaultValue={active?.secondaryColor ?? "#c4f542"} className="h-11 w-full cursor-pointer bg-bg-2" /></label>
            <label className="block"><span className="eyebrow">Yazı tipi</span><select name="fontFamily" defaultValue={active?.fontFamily ?? "Inter"} className={inputCls}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {([["logo", "Logo", active?.logoFileId], ["cover", "Kapak görseli", active?.coverFileId], ["bg", "Arka plan", active?.bgFileId]] as const).map(([k, label, current]) => (
              <div key={k}>
                <label className="block"><span className="eyebrow">{label}</span><input type="file" name={k} accept="image/png,image/jpeg,image/webp" className={inputCls} /></label>
                {current && <><input type="hidden" name={`${k}.current`} value={current} /><label className="mt-1 flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" name={`${k}.remove`} className="accent-lime" /> Şu anki görseli kaldır</label></>}
              </div>
            ))}
          </div>
          <fieldset><legend className="eyebrow mb-1">Sayfa bölümleri</legend>
            <div className="flex flex-wrap gap-3">{SECTIONS.map(([k, l]) => <label key={k} className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="sections" value={k} defaultChecked={activeLayout.sections.includes(k)} className="accent-lime" />{l}</label>)}</div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm">Kapak düzeni
              <select name="heroStyle" defaultValue={activeLayout.heroStyle} className={`${inputCls} w-auto!`}><option value="centered">Ortalı</option><option value="split">Bölünmüş</option><option value="fullbleed">Tam genişlik</option></select></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="activate" className="accent-lime" /> Hemen yayına al</label>
          </div>
        </MiniForm>
      </Panel>
      <Panel title="Tema sürümleri" className="lg:col-span-5">
        {!c.themes.length ? <Empty>Henüz tema yok.</Empty> : (
          <ul className="space-y-2">
            {c.themes.map((t) => (
              <li key={t.version} className="pixel-corners flex flex-wrap items-center gap-3 bg-bg-2 p-3">
                <span className="flex gap-1"><span className="h-6 w-6" style={{ background: t.primaryColor }} /><span className="h-6 w-6" style={{ background: t.secondaryColor }} /></span>
                <span className="min-w-0 flex-1 text-sm"><span className="font-semibold">v{t.version}</span> · {t.fontFamily}<span className="block text-xs text-muted">{fmtDate.format(t.createdAt)}</span></span>
                <Link href={`/etkinlik/${e.slug}?onizleme=${t.version}`} target="_blank" className="text-xs font-semibold text-lavender hover:text-lime">Ön izle ↗</Link>
                {t.isActive ? <Badge tone="lime">Yayında</Badge> : !locked && (
                  <MiniForm action={activateThemeAction} submit="Yayına al" ghost className="flex items-center"><input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="version" value={t.version} /></MiniForm>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      </>}
      {bolum === "sayfa" && <>
      <Panel title="Sıkça sorulan sorular" className="lg:col-span-6">
        <ul className="mb-4 space-y-2">
          {c.faqs.map((f) => (
            <li key={f.id} className="flex items-start gap-2 text-sm">
              <span className="min-w-0 flex-1"><span className="font-semibold">{f.question}</span><span className="block text-muted">{f.answer}</span></span>
              {!locked && <MiniForm action={removeFaqAction} submit="Sil" ghost confirm="Soru silinsin mi?" className="flex"><input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="id" value={f.id} /></MiniForm>}
            </li>
          ))}
        </ul>
        {!locked && (
          <MiniForm action={faqAction} submit="Soru ekle" className="space-y-2">
            {hidden}<input type="hidden" name="order" value={c.faqs.length} />
            <input name="question" required minLength={3} placeholder="Soru" className={inputCls} aria-label="Soru" />
            <textarea name="answer" required rows={2} placeholder="Cevap" className={inputCls} aria-label="Cevap" />
          </MiniForm>
        )}
      </Panel>
      <Panel title="Sponsorlar" className="lg:col-span-12">
        <ul className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {c.sponsors.map((x) => (
            <li key={x.id} className="pixel-corners flex items-start gap-2 bg-bg-2 p-3 text-sm">
              <span className="min-w-0 flex-1"><span className="font-semibold">{x.name}</span> <Badge tone="violet">{x.category}</Badge>
                <span className="block text-muted">{x.cashAmount != null ? `Nakdi ₺${x.cashAmount.toLocaleString("tr-TR")}` : ""}{x.inKindNote ? `Ayni: ${x.inKindNote}` : ""}</span></span>
              {!locked && <MiniForm action={removeSponsorAction} submit="Sil" ghost confirm="Sponsor silinsin mi?" className="flex"><input type="hidden" name="eventId" value={e.id} /><input type="hidden" name="id" value={x.id} /></MiniForm>}
            </li>
          ))}
        </ul>
        {!locked && (
          <MiniForm action={sponsorAction} submit="Sponsor ekle" className="grid gap-2 sm:grid-cols-3">
            {hidden}
            <input name="name" required placeholder="Ad" className={inputCls} aria-label="Sponsor adı" />
            <input name="category" required placeholder="Kategori (Altın, Ayni…)" className={inputCls} aria-label="Kategori" />
            <input name="url" type="url" placeholder="https://…" className={inputCls} aria-label="Web adresi" />
            <input name="cashAmount" type="number" min={0} step="0.01" placeholder="Nakdi katkı (₺)" className={inputCls} aria-label="Nakdi katkı" />
            <input name="inKindNote" placeholder="Ayni katkı notu" className={`${inputCls} sm:col-span-2`} aria-label="Ayni katkı" />
            <label className="sm:col-span-3"><span className="eyebrow">Logo</span><input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className={inputCls} /></label>
          </MiniForm>
        )}
      </Panel>
      </>}
    </div>
  );
}

export default function Page(props: PageProps<"/panel/yonetim/[slug]/ayarlar">) {
  return <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 lg:px-8"><Suspense fallback={<p className="font-pixel text-muted">Yükleniyor…</p>}><Content params={props.params} searchParams={props.searchParams as Promise<{ bolum?: string }>} /></Suspense></main>;
}
