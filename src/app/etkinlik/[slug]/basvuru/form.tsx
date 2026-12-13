"use client";
import { ActionForm, Field, Submit } from "@/components/form";
import { applyAction, guestApplyAction } from "./actions";

type Ctx = {
  eventId: string; maxMb: number; guest?: boolean; emailDomains?: string[];
  faculties: { name: string; departments: { id: string; name: string }[] }[];
  formFields: { key: string; label: string; type: string; required: boolean; options: unknown }[];
  mine: null | { id: string; studentNo: string; fullName: string; phone: string; departmentId: string; grade: number; gpa: number; category: string; transcriptFileId: string; githubUrl: string | null; portfolioUrl: string | null; experience: string | null; technologies: string | null; motivation: string | null; extra: Record<string, string> };
};

export function ApplicationForm({ eventId, maxMb, faculties, formFields, mine, guest = false, emailDomains = [] }: Ctx) {
  const deps = faculties.flatMap((f) => f.departments.map((d) => ({ value: d.id, label: `${f.name} · ${d.name}` })));
  return (
    <ActionForm action={guest ? guestApplyAction : applyAction}>
      {(s) => (
        <div className="space-y-8">
          <input type="hidden" name="eventId" value={eventId} />
          {mine && <><input type="hidden" name="applicationId" value={mine.id} /><input type="hidden" name="existingTranscriptId" value={mine.transcriptFileId} /></>}
          {guest && (
            <fieldset className="grid gap-4 md:grid-cols-2">
              <legend className="mb-1 font-display text-xl font-bold">1 · Hesabın</legend>
              <p className="text-sm text-muted md:col-span-2">Ayrıca kayıt olmana gerek yok: başvurunla birlikte hesabın da açılır. Sonucu bu e-posta ve şifreyle giriş yapıp takip edersin.</p>
              <Field name="email" label="Üniversite e-postan" type="email" autoComplete="email" state={s}
                placeholder={emailDomains[0] ? `ad.soyad@${emailDomains[0]}` : undefined} hint={emailDomains.length ? `Yalnızca @${emailDomains.join(", @")} adresleri kabul edilir.` : undefined} />
              <Field name="password" label="Şifre belirle" type="password" autoComplete="new-password" state={s} hint="En az 10 karakter, harf ve rakam içersin." />
            </fieldset>
          )}
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-3 font-display text-xl font-bold">{guest ? 2 : 1} · Kimlik ve iletişim</legend>
            <Field name="fullName" label="Ad soyad" state={s} autoComplete="name" defaultValue={mine?.fullName} />
            <Field name="studentNo" label="Öğrenci numarası" state={s} defaultValue={mine?.studentNo} />
            <Field name="phone" label="Telefon" type="tel" state={s} autoComplete="tel" defaultValue={mine?.phone} placeholder="05xx xxx xx xx" />
            <Field name="departmentId" label="Fakülte / bölüm" as="select" options={deps} state={s} defaultValue={mine?.departmentId} />
          </fieldset>
          <fieldset className="grid gap-4 md:grid-cols-3">
            <legend className="mb-3 font-display text-xl font-bold">{guest ? 3 : 2} · Akademik</legend>
            <Field name="grade" label="Sınıf" as="select" options={[1, 2, 3, 4, 5, 6].map((g) => ({ value: String(g), label: `${g}. sınıf` }))} state={s} defaultValue={mine?.grade} />
            <Field name="gpa" label="GNO" type="number" step="0.01" min={0} max={4} state={s} defaultValue={mine?.gpa} />
            <Field name="category" label="Kategori" as="select" options={[{ value: "PROGRAMMER", label: "Yazılımcı" }, { value: "DESIGNER", label: "Tasarımcı" }]} state={s} defaultValue={mine?.category} />
            <div className="md:col-span-3">
              <Field name="transcript" label="Transkript (PDF)" type="file" accept="application/pdf" required={!mine} state={s}
                hint={mine ? `Yüklü transkript duruyor; değiştirmek için yeni dosya seçin (en fazla ${maxMb} MB).` : `En fazla ${maxMb} MB, yalnızca PDF.`} />
            </div>
          </fieldset>
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-3 font-display text-xl font-bold">{guest ? 4 : 3} · Seni tanıyalım</legend>
            <Field name="githubUrl" label="GitHub profili" type="url" required={false} state={s} defaultValue={mine?.githubUrl ?? ""} placeholder="https://github.com/kullanici" />
            <Field name="portfolioUrl" label="Portfolyo" type="url" required={false} state={s} defaultValue={mine?.portfolioUrl ?? ""} />
            <Field name="technologies" label="Kullandığın teknolojiler" required={false} state={s} defaultValue={mine?.technologies ?? ""} placeholder="Unity, Godot, Blender…" />
            <Field name="experience" label="Deneyim" as="textarea" rows={3} maxLength={2000} required={false} state={s} defaultValue={mine?.experience ?? ""} />
            <div className="md:col-span-2"><Field name="motivation" label="Motivasyon" as="textarea" maxLength={2000} required={false} state={s} defaultValue={mine?.motivation ?? ""} /></div>
            {formFields.filter((f) => f.type !== "FILE").map((f) => (
              <Field key={f.key} name={`extra.${f.key}`} label={f.label} required={f.required} state={s} defaultValue={mine?.extra[f.key] ?? ""}
                as={f.type === "TEXTAREA" ? "textarea" : f.type === "SELECT" ? "select" : "input"}
                type={f.type === "NUMBER" ? "number" : f.type === "URL" ? "url" : "text"}
                options={Array.isArray(f.options) ? (f.options as string[]).map((o) => ({ value: o, label: o })) : undefined} />
            ))}
          </fieldset>
          <div className="max-w-sm"><Submit>{mine ? "Başvuruyu güncelle ▸" : "Başvuruyu gönder ▸"}</Submit></div>
        </div>
      )}
    </ActionForm>
  );
}
