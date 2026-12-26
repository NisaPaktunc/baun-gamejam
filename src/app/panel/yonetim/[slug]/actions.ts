"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { setPhases, setStatus } from "@/modules/event/event.service";
import { decide, finalizeSelection, refreshGithub, scoreApplication } from "@/modules/application/application.service";
import { applyGeneration, assignWorkspace, moveMember, previewTeams, removeParticipant } from "@/modules/team/team.service";
import { extendJam, setJamTheme, updateTicket } from "@/modules/jam/jam.service";
import { createAnnouncement } from "@/modules/announce/announce.service";
import { issueCertificates, saveCertificateTemplate } from "@/modules/certificate/certificate.service";
import { createSession, updateSession } from "@/modules/training/training.service";
import { inviteStaff, removeStaff } from "@/modules/users/users.service";
import { resetEmailTemplate, retryFailedEmails, saveEmailTemplate } from "@/modules/notify/notify.service";
import { setJuryCriteria } from "@/modules/jury/jury.service";

const s = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" && v.trim() !== "" ? v : undefined; };
const id = z.string().cuid();
/** datetime-local değeri Türkiye saatidir (UTC+3); sunucuda doğru ana çevrilir. */
const trDate = (v?: string) => (v ? new Date(`${v}:00+03:00`) : undefined);
const refresh = () => revalidatePath("/panel/yonetim", "layout");

export async function statusAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await setStatus(await getPrincipal(), { eventId: s(fd, "eventId"), status: s(fd, "status") }); });
  refresh(); return r;
}
export async function phasesAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => {
    const phases = (["APPLICATION", "TRAINING", "JAM", "RESULTS"] as const)
      .map((type) => ({ type, startsAt: trDate(s(fd, `${type}.start`)), endsAt: trDate(s(fd, `${type}.end`)) }))
      .filter((p) => p.startsAt && p.endsAt);
    await setPhases(await getPrincipal(), { eventId: s(fd, "eventId"), phases });
  });
  refresh(); return r;
}
export async function decideAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await decide(await getPrincipal(), { applicationId: s(fd, "applicationId"), decision: s(fd, "decision"), reason: s(fd, "reason") }); });
  refresh(); return r;
}
export async function finalizeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let msg = "";
  const r = await runAction(async () => {
    const res = await finalizeSelection(await getPrincipal(), id.parse(s(fd, "eventId")));
    msg = `${res.accepted} kabul, ${res.waitlisted} yedek.`;
  });
  refresh(); return r?.ok ? { ok: true, error: undefined, fieldErrors: { info: msg } } : r;
}
export async function previewTeamsAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await previewTeams(await getPrincipal(), id.parse(s(fd, "eventId"))); });
  refresh(); return r;
}
export async function applyTeamsAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await applyGeneration(await getPrincipal(), id.parse(s(fd, "generationId")), s(fd, "reason")); });
  refresh(); return r;
}
export async function themeAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await setJamTheme(await getPrincipal(), { eventId: s(fd, "eventId"), theme: s(fd, "theme"), revealAt: trDate(s(fd, "revealAt")), submissionEnd: trDate(s(fd, "submissionEnd")) }); });
  refresh(); return r;
}
export async function extendAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => {
    const until = trDate(s(fd, "until"));
    if (!until) throw new AppError("VALIDATION", "Yeni bitiş tarihini seçin.");
    await extendJam(await getPrincipal(), id.parse(s(fd, "eventId")), until, z.string().trim().min(5).parse(s(fd, "reason")));
  });
  refresh(); return r;
}
export async function announceAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => {
    await createAnnouncement(await getPrincipal(), {
      eventId: s(fd, "eventId"), title: s(fd, "title"), body: s(fd, "body"), audience: fd.getAll("audience").filter((x) => typeof x === "string"),
      sendEmail: fd.get("sendEmail") === "on", publishAt: trDate(s(fd, "publishAt")),
    });
  });
  refresh(); return r;
}
export async function certificatesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let n = 0;
  const r = await runAction(async () => { const res = await issueCertificates(await getPrincipal(), id.parse(s(fd, "eventId"))); n = res.created; });
  refresh(); return r?.ok ? { ok: true, fieldErrors: { info: `${n} belge düzenlendi.` } } : r;
}
export async function scoreAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => {
    const scores = [...fd.entries()].filter(([k, v]) => k.startsWith("c.") && typeof v === "string" && v !== "").map(([k, v]) => ({ criterionId: k.slice(2), score: Number(v) }));
    await scoreApplication(await getPrincipal(), { applicationId: s(fd, "applicationId"), scores, note: s(fd, "note") });
  });
  refresh(); return r;
}
export async function moveMemberAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await moveMember(await getPrincipal(), { eventId: s(fd, "eventId"), userId: s(fd, "userId"), toTeamId: s(fd, "toTeamId"), reason: s(fd, "reason") }); });
  refresh(); return r;
}
export async function workspaceAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await assignWorkspace(await getPrincipal(), { eventId: s(fd, "eventId"), teamId: s(fd, "teamId"), workspace: s(fd, "workspace") ?? null }); });
  refresh(); return r;
}
const staffOf = (fd: FormData) => fd.getAll("staff").filter((x): x is string => typeof x === "string").map((v) => { const [userId, role] = v.split(":"); return { userId, role }; });

export async function sessionAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => {
    const staff = staffOf(fd);
    await createSession(await getPrincipal(), {
      eventId: s(fd, "eventId"), title: s(fd, "title"), description: s(fd, "description"), location: s(fd, "location"),
      startsAt: trDate(s(fd, "startsAt")), plannedMinutes: Number(s(fd, "plannedMinutes")), staff,
    });
  });
  refresh(); return r;
}
export async function updateSessionAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => {
    await updateSession(await getPrincipal(), {
      sessionId: s(fd, "sessionId"), title: s(fd, "title"), description: s(fd, "description"), location: s(fd, "location"),
      // Süresi onaylanmış oturumda bu alanlar formda yer almaz.
      ...(fd.has("startsAt") && { startsAt: trDate(s(fd, "startsAt")), plannedMinutes: Number(s(fd, "plannedMinutes")), staff: staffOf(fd) }),
    });
  });
  refresh(); return r;
}
export async function inviteStaffAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let created = false;
  const r = await runAction(async () => { ({ created } = await inviteStaff(await getPrincipal(), { eventId: s(fd, "eventId"), email: s(fd, "email"), fullName: s(fd, "fullName"), role: s(fd, "role") })); });
  refresh();
  return r?.ok ? { ok: true, fieldErrors: { info: created ? "Eklendi. Şifre belirleme bağlantısı e-postayla gönderiliyor." : "Eklendi ve bilgilendirildi." } } : r;
}
export async function removeStaffAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await removeStaff(await getPrincipal(), { eventId: s(fd, "eventId"), userId: s(fd, "userId"), role: s(fd, "role") }); });
  refresh(); return r;
}
export async function emailTemplateAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await saveEmailTemplate(await getPrincipal(), { eventId: s(fd, "eventId"), key: s(fd, "key"), subject: s(fd, "subject"), body: s(fd, "body") }); });
  refresh(); return r;
}
export async function resetTemplateAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await resetEmailTemplate(await getPrincipal(), id.parse(s(fd, "eventId")), z.string().parse(s(fd, "key"))); });
  refresh(); return r;
}
export async function retryEmailsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let n = 0;
  const r = await runAction(async () => { n = await retryFailedEmails(await getPrincipal(), id.parse(s(fd, "eventId"))); });
  refresh(); return r?.ok ? { ok: true, fieldErrors: { info: `${n} e-posta yeniden sıraya alındı.` } } : r;
}
export async function certificateTemplateAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await saveCertificateTemplate(await getPrincipal(), { eventId: s(fd, "eventId"), type: s(fd, "type"), title: s(fd, "title"), body: s(fd, "body") }); });
  refresh(); return r;
}
export async function juryCriteriaAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => {
    const criteria = [0, 1, 2, 3, 4, 5].map((i) => ({ name: s(fd, `n${i}`), weight: Number(s(fd, `w${i}`)), minScore: Number(s(fd, `min${i}`) ?? 0), maxScore: Number(s(fd, `max${i}`) ?? 10) })).filter((c) => c.name);
    await setJuryCriteria(await getPrincipal(), { eventId: s(fd, "eventId"), criteria });
  });
  refresh(); return r;
}
export async function removeParticipantAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await removeParticipant(await getPrincipal(), { eventId: s(fd, "eventId"), userId: s(fd, "userId"), reason: s(fd, "reason") }); });
  refresh(); return r;
}
export async function ticketAction(_: ActionState, fd: FormData) {
  const r = await runAction(async () => { await updateTicket(await getPrincipal(), id.parse(s(fd, "ticketId")), z.enum(["IN_PROGRESS", "RESOLVED"]).parse(s(fd, "status"))); });
  revalidatePath("/panel", "layout"); return r;
}
export async function githubAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let found = true;
  const r = await runAction(async () => { found = !!(await refreshGithub(await getPrincipal(), id.parse(s(fd, "applicationId")))); });
  refresh();
  return r?.ok ? { ok: true, fieldErrors: { info: found ? "GitHub özeti güncellendi." : "GitHub'a ulaşılamadı; başvuru etkilenmedi, sonra tekrar deneyin." } } : r;
}
