"use client";
import { ActionForm, Field, Submit } from "@/components/form";
import { applyAction, guestApplyAction, trackedApplyAction } from "./actions";
import { CharacterPicker } from "./character-picker";

type Ctx = {
  eventId: string; maxMb: number; guest?: boolean; trackCode?: string; emailDomains?: string[]; teams: { programmersPerTeam: number; designersPerTeam: number };
  faculties: { name: string; departments: { id: string; name: string }[] }[];
  formFields: { key: string; label: string; type: string; required: boolean; options: unknown }[];
  mine: null | { id: string; studentNo: string; fullName: string; phone: string; departmentId: string; grade: number; gpa: number; category: string; flexibleRole: boolean; skillLevel: string | null; primaryArchetype: string | null; secondaryArchetype: string | null; teamFitConsentAt: Date | null; transcriptFileId: string; githubUrl: string | null; portfolioUrl: string | null; experience: string | null; technologies: string | null; motivation: string | null; extra: Record<string, string> };
};

export function ApplicationForm({ eventId, maxMb, faculties, formFields, mine, guest = false, trackCode, emailDomains = [], teams }: Ctx) {
  const deps = faculties.flatMap((f) => f.departments.map((d) => ({ value: d.id, label: `${f.name} · ${d.name}` })));
  return (
    <ActionForm action={trackCode ? trackedApplyAction : guest ? guestApplyAction : applyAction}>
      {(s) => (
        <div className="space-y-8">
          <input type="hidden" name="eventId" value={eventId} />
          {trackCode && <input type="hidden" name="kod" value={trackCode} />}
          {mine && <><input type="hidden" name="applicationId" value={mine.id} /><input type="hidden" name="existingTranscriptId" value={mine.transcriptFileId} /></>}
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-3 font-display text-xl font-bold">1 · Kimlik ve iletişim</legend>
            <Field name="fullName" label="Ad soyad" state={s} autoComplete="name" defaultValue={mine?.fullName} />
            <Field name="studentNo" label="Öğrenci numarası" state={s} defaultValue={mine?.studentNo} />
            {guest && (
              <Field name="email" label="Üniversite e-postan" type="email" autoComplete="email" state={s}
                placeholder={emailDomains[0] ? `ad.soyad@${emailDomains[0]}` : undefined}
                hint={`${emailDomains.length ? `Yalnızca @${emailDomains.join(", @")} adresleri. ` : ""}Sonuç ve seçilirsen giriş bağlantın buraya gelir.`} />
            )}
            <Field name="phone" label="Telefon" type="tel" state={s} autoComplete="tel" defaultValue={mine?.phone} placeholder="05xx xxx xx xx" />
            <Field name="departmentId" label="Fakülte / bölüm" as="select" options={deps} state={s} defaultValue={mine?.departmentId} />
          </fieldset>
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-1 font-display text-xl font-bold">2 · Jam&apos;deki rolün</legend>
            <p className="text-sm text-muted md:col-span-2">Takımlar {teams.designersPerTeam} tasarımcı + {teams.programmersPerTeam} yazılımcıdan oluşur. Bölümün ne olursa olsun, Jam&apos;de yapmak istediğin işi seç.</p>
            <Field name="role" label="Jam'de ne yapmak istersin?" as="select" state={s} defaultValue={mine ? `${mine.category}${mine.flexibleRole ? "_FLEX" : ""}` : undefined}
              options={[{ value: "PROGRAMMER", label: "Yazılım" }, { value: "DESIGNER", label: "Tasarım (görsel, ses, oyun tasarımı)" }, { value: "PROGRAMMER_FLEX", label: "İkisi de olur, ağırlıklı yazılım" }, { value: "DESIGNER_FLEX", label: "İkisi de olur, ağırlıklı tasarım" }]} />
            <Field name="skillLevel" label="Bu roldeki seviyen" as="select" state={s} defaultValue={mine?.skillLevel ?? undefined}
              options={[{ value: "BEGINNER", label: "Başlangıç: yeni öğreniyorum" }, { value: "INTERMEDIATE", label: "Orta: birkaç proje yaptım" }, { value: "ADVANCED", label: "İleri: rahatça üretirim" }]} />
          </fieldset>
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-3 font-display text-xl font-bold">3 · Akademik</legend>
            <Field name="grade" label="Sınıf" as="select" options={[1, 2, 3, 4, 5, 6].map((g) => ({ value: String(g), label: `${g}. sınıf` }))} state={s} defaultValue={mine?.grade} />
            <Field name="gpa" label="GNO" type="number" step="0.01" min={0} max={4} state={s} defaultValue={mine?.gpa} />
            <div className="md:col-span-3">
              <Field name="transcript" label="Transkript (PDF)" type="file" accept="application/pdf" required={!mine} state={s}
                hint={mine ? `Yüklü transkript duruyor; değiştirmek için yeni dosya seçin (en fazla ${maxMb} MB).` : `En fazla ${maxMb} MB, yalnızca PDF.`} />
            </div>
          </fieldset>
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-3 font-display text-xl font-bold">4 · Seni tanıyalım</legend>
            <Field name="githubUrl" label="GitHub profili (yazılımcılar için)" type="url" required={false} state={s} defaultValue={mine?.githubUrl ?? ""} placeholder="https://github.com/kullanici" />
            <Field name="portfolioUrl" label="Portfolyo (tasarımcılar için: Behance, ArtStation, itch.io…)" type="url" required={false} state={s} defaultValue={mine?.portfolioUrl ?? ""} />
            <Field name="technologies" label="Kullandığın teknolojiler" required={false} state={s} defaultValue={mine?.technologies ?? ""} placeholder="Unity, Godot, Blender…" />
            <Field name="experience" label="Daha önce yaptığın oyun ya da projeler" as="textarea" rows={3} maxLength={2000} required={false} state={s} defaultValue={mine?.experience ?? ""} />
            <div className="md:col-span-2"><Field name="motivation" label="Neden katılmak istiyorsun?" as="textarea" maxLength={2000} required={false} state={s} defaultValue={mine?.motivation ?? ""} /></div>
            {formFields.filter((f) => f.type !== "FILE").map((f) => (
              <Field key={f.key} name={`extra.${f.key}`} label={f.label} required={f.required} state={s} defaultValue={mine?.extra[f.key] ?? ""}
                as={f.type === "TEXTAREA" ? "textarea" : f.type === "SELECT" ? "select" : "input"}
                type={f.type === "NUMBER" ? "number" : f.type === "URL" ? "url" : "text"}
                options={Array.isArray(f.options) ? (f.options as string[]).map((o) => ({ value: o, label: o })) : undefined} />
            ))}
          </fieldset>
          <fieldset className="space-y-4">
            <legend className="mb-1 font-display text-xl font-bold">5 · Takım uyumu</legend>
            <CharacterPicker initial={{ primary: mine?.primaryArchetype, secondary: mine?.secondaryArchetype }} error={s?.fieldErrors?.primaryArchetype} />
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="teamFitConsent" defaultChecked={!!mine?.teamFitConsentAt} className="mt-1 h-4 w-4 accent-lime" />
              <span className="text-muted">Seçtiğim karakterlerin yalnızca bu etkinlikte takım oluşturmak için kullanılmasına açık rıza veriyorum. Rıza vermezsem karakter bilgim saklanmaz ve takımım yalnızca rol ve seviyeye göre kurulur.</span>
            </label>
          </fieldset>
          <div className="max-w-sm"><Submit>{mine ? "Başvuruyu güncelle ▸" : "Başvuruyu gönder ▸"}</Submit></div>
        </div>
      )}
    </ActionForm>
  );
}
