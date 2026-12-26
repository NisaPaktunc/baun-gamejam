"use server";
import { redirect } from "next/navigation";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal, requestMeta } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { uploadFile } from "@/modules/files/files.service";
import { submitApplication, submitGuestApplication, updateMyApplication, updateTrackedApplication } from "@/modules/application/application.service";

/** Form "role" alanı servis tarafında category olarak doğrulanır; hatayı doğru alana taşı. */
const mapRoleError = (r: ActionState) => { if (r?.fieldErrors?.category) r.fieldErrors.role = r.fieldErrors.category; return r; };

const strOf = (fd: FormData) => (k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : undefined);

function formInput(fd: FormData) {
  const str = strOf(fd);
  const extra = Object.fromEntries([...fd.entries()].filter(([k, v]) => k.startsWith("extra.") && typeof v === "string").map(([k, v]) => [k.slice(6), v as string]));
  return {
    eventId: str("eventId"), studentNo: str("studentNo"), fullName: str("fullName"), phone: str("phone"), departmentId: str("departmentId"),
    grade: str("grade"), gpa: str("gpa")?.replace(",", "."), category: str("role")?.replace("_FLEX", ""), flexibleRole: !!str("role")?.endsWith("_FLEX"),
    skillLevel: str("skillLevel") || undefined, primaryArchetype: str("primaryArchetype") || undefined, secondaryArchetype: str("secondaryArchetype") || undefined,
    teamFitConsent: fd.get("teamFitConsent") === "on",
    githubUrl: str("githubUrl"), portfolioUrl: str("portfolioUrl"), experience: str("experience"), technologies: str("technologies"), motivation: str("motivation"), extra,
  };
}

/** Girişsiz başvuru: hesap bilgileri formla birlikte gelir. */
export async function guestApplyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let slug = "", kod = "";
  const r = await runAction(async () => {
    const file = fd.get("transcript");
    const transcript = file instanceof File && file.size > 0 ? { name: file.name, data: Buffer.from(await file.arrayBuffer()) } : null;
    const str = strOf(fd);
    const res = await submitGuestApplication({ ...formInput(fd), email: str("email") }, transcript, await requestMeta());
    slug = res.eventSlug;
    kod = res.trackToken;
  });
  if (r?.error || !slug) return mapRoleError(r);
  redirect(`/etkinlik/${slug}/basvuru/alindi?kod=${encodeURIComponent(kod)}`);
}

/** Hesabı olmayan başvuranın kişisel bağlantısıyla güncelleme. */
export async function trackedApplyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const kod = strOf(fd)("kod") ?? "";
  const r = await runAction(async () => {
    const file = fd.get("transcript");
    const transcript = file instanceof File && file.size > 0 ? { name: file.name, data: Buffer.from(await file.arrayBuffer()) } : null;
    await updateTrackedApplication(kod, formInput(fd), transcript, await requestMeta());
  });
  if (r?.ok) redirect(`/basvuru-takip?kod=${encodeURIComponent(kod)}&kaydedildi=1`);
  return mapRoleError(r);
}

export async function applyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const r = await runAction(async () => {
    const p = await getPrincipal();
    const str = strOf(fd);
    let transcriptFileId = str("existingTranscriptId");
    const file = fd.get("transcript");
    if (file instanceof File && file.size > 0) {
      const saved = await uploadFile(p, "transcript", { name: file.name, data: Buffer.from(await file.arrayBuffer()) });
      transcriptFileId = saved.id;
    }
    if (!transcriptFileId) throw new AppError("VALIDATION", "Transkript (PDF) yükleyin.");
    const input = { ...formInput(fd), transcriptFileId };
    const appId = str("applicationId");
    if (appId) await updateMyApplication(p, appId, input);
    else await submitApplication(p, input);
  });
  if (r?.ok) redirect("/panel/basvurularim?kaydedildi=1");
  return mapRoleError(r);
}
