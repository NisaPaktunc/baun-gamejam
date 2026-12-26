"use server";
import { revalidatePath } from "next/cache";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { all, bool, num, str } from "@/lib/form";
import { uploadOne } from "@/modules/files/form-upload";
import {
  activateTheme, addFaq, addFormField, addSponsor, createThemeVersion, removeFaq, removeFormField, removeSponsor,
  setSelectionCriteria, updateEvent, updateSettings,
} from "@/modules/event/event.service";

const refresh = () => { revalidatePath("/panel/yonetim", "layout"); revalidatePath("/etkinlik", "layout"); };
const act = (fn: (fd: FormData) => Promise<unknown>) => async (_: ActionState, fd: FormData) => {
  const r = await runAction(async () => { await fn(fd); });
  refresh();
  return r;
};

export const eventInfoAction = act(async (fd) => updateEvent(await getPrincipal(), {
  eventId: str(fd, "eventId"), name: str(fd, "name"), description: str(fd, "description"), location: str(fd, "location"), contact: str(fd, "contact"), rules: str(fd, "rules"),
}));

/** Tüm etkinlik kuralları tek formdan; doğrulama ve tutarlılık (takım × kontenjan) şemada. */
export const settingsAction = act(async (fd) => updateSettings(await getPrincipal(), {
  eventId: str(fd, "eventId"),
  settings: {
    quotas: { programmer: num(fd, "quotas.programmer"), designer: num(fd, "quotas.designer") },
    application: {
      allowedEmailDomains: (str(fd, "application.allowedEmailDomains") ?? "").split(/[\s,]+/).filter(Boolean),
      transcriptMaxMb: num(fd, "application.transcriptMaxMb"),
      allowUpdateUntilDeadline: bool(fd, "application.allowUpdateUntilDeadline"),
    },
    selection: {
      priorityGrades: all(fd, "selection.priorityGrades").map(Number),
      gradePriorityBonus: num(fd, "selection.gradePriorityBonus"),
      previouslyRejectedBonus: num(fd, "selection.previouslyRejectedBonus"),
      invitationDays: num(fd, "selection.invitationDays"),
    },
    attendance: {
      minRatePercent: num(fd, "attendance.minRatePercent"), qrValiditySeconds: num(fd, "attendance.qrValiditySeconds"),
      lateAfterMinutes: num(fd, "attendance.lateAfterMinutes"), warnBelowPercent: num(fd, "attendance.warnBelowPercent"),
    },
    creativeInputs: (["concept", "color", "sentence"] as const).map((kind) => ({ kind, count: num(fd, `creative.${kind}`) ?? 0 })).filter((c) => c.count > 0),
    teams: { count: num(fd, "teams.count"), programmersPerTeam: num(fd, "teams.programmersPerTeam"), designersPerTeam: num(fd, "teams.designersPerTeam") },
    certificates: { participantMinAttendancePercent: num(fd, "certificates.participantMinAttendancePercent"), requireSubmission: bool(fd, "certificates.requireSubmission") },
    reminders: {
      applicationHours: num(fd, "reminders.applicationHours"), invitationHours: num(fd, "reminders.invitationHours"), trainingHours: num(fd, "reminders.trainingHours"),
      submissionHours: num(fd, "reminders.submissionHours"), juryHours: num(fd, "reminders.juryHours"),
    },
  },
}));

export const criteriaAction = act(async (fd) => setSelectionCriteria(await getPrincipal(), {
  eventId: str(fd, "eventId"),
  criteria: [0, 1, 2, 3, 4, 5].map((i) => ({ name: str(fd, `n${i}`), weight: num(fd, `w${i}`), maxScore: num(fd, `m${i}`) })).filter((c) => c.name),
}));

export const formFieldAction = act(async (fd) => addFormField(await getPrincipal(), {
  eventId: str(fd, "eventId"), key: str(fd, "key"), label: str(fd, "label"), type: str(fd, "type"), required: bool(fd, "required"),
  options: str(fd, "options")?.split(",").map((x) => x.trim()).filter(Boolean),
}));
export const removeFormFieldAction = act(async (fd) => removeFormField(await getPrincipal(), { eventId: str(fd, "eventId"), id: str(fd, "id") }));

/** Yeni tema = yeni sürüm; eski sürümler ve arşiv sayfaları etkilenmez (kabul testi 20). */
export const themeVersionAction = act(async (fd) => {
  const p = await getPrincipal();
  // Yeni görsel seçilmezse önceki sürümün görseli taşınır; "kaldır" işaretliyse boş bırakılır.
  const image = async (k: string) => (await uploadOne(p, fd, k, "image")) ?? (bool(fd, `${k}.remove`) ? undefined : str(fd, `${k}.current`));
  await createThemeVersion(p, {
    logoFileId: await image("logo"), coverFileId: await image("cover"), bgFileId: await image("bg"),
    eventId: str(fd, "eventId"), primaryColor: str(fd, "primaryColor"), secondaryColor: str(fd, "secondaryColor"), fontFamily: str(fd, "fontFamily"),
    layout: { sections: all(fd, "sections"), heroStyle: str(fd, "heroStyle") },
  }, { activate: bool(fd, "activate") });
});
export const activateThemeAction = act(async (fd) => activateTheme(await getPrincipal(), str(fd, "eventId") ?? "", num(fd, "version") ?? 0));

export const faqAction = act(async (fd) => addFaq(await getPrincipal(), { eventId: str(fd, "eventId"), question: str(fd, "question"), answer: str(fd, "answer"), order: num(fd, "order") ?? 0 }));
export const removeFaqAction = act(async (fd) => removeFaq(await getPrincipal(), { eventId: str(fd, "eventId"), id: str(fd, "id") }));
export const sponsorAction = act(async (fd) => {
  const p = await getPrincipal();
  await addSponsor(p, {
    eventId: str(fd, "eventId"), name: str(fd, "name"), url: str(fd, "url"), category: str(fd, "category"), cashAmount: num(fd, "cashAmount"), inKindNote: str(fd, "inKindNote"),
    logoFileId: await uploadOne(p, fd, "logo", "image"),
  });
});
export const removeSponsorAction = act(async (fd) => removeSponsor(await getPrincipal(), { eventId: str(fd, "eventId"), id: str(fd, "id") }));
