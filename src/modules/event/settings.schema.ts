import { z } from "zod";

const hours = z.number().int().min(0).max(168);

/** Event.settings — kodda sabit tutulmayan tüm etkinlik kuralları (Gereksinim 20). */
export const eventSettingsSchema = z
  .object({
    quotas: z.object({
      programmer: z.number().int().min(0),
      designer: z.number().int().min(0),
    }),
    application: z.object({
      allowedEmailDomains: z.array(z.string().min(3)).min(1),
      transcriptMaxMb: z.number().positive().max(10),
      allowUpdateUntilDeadline: z.boolean(),
    }),
    selection: z.object({
      priorityGrades: z.array(z.number().int().min(1).max(6)),
      gradePriorityBonus: z.number().min(0),
      previouslyRejectedBonus: z.number().min(0),
      invitationDays: z.number().int().positive(),
    }),
    attendance: z.object({
      minRatePercent: z.number().min(0).max(100),
      qrValiditySeconds: z.number().int().min(15).max(3600),
      lateAfterMinutes: z.number().int().min(0),
      warnBelowPercent: z.number().min(0).max(100),
    }),
    creativeInputs: z
      .array(
        z.object({
          kind: z.enum(["concept", "color", "sentence"]),
          count: z.number().int().min(1).max(10),
        }),
      )
      .min(1),
    teams: z.object({
      count: z.number().int().positive(),
      programmersPerTeam: z.number().int().min(0),
      designersPerTeam: z.number().int().min(0),
    }),
    certificates: z.object({
      participantMinAttendancePercent: z.number().min(0).max(100),
      requireSubmission: z.boolean(),
    }),
    /** Son tarihten kaç saat önce hatırlatılacağı; 0 kapatır. Eski etkinlik kayıtlarında bulunmayabilir. */
    reminders: z.object({
      applicationHours: hours.default(24),
      invitationHours: hours.default(24),
      trainingHours: hours.default(24),
      submissionHours: hours.default(6),
      juryHours: hours.default(48),
    }).prefault({}),
  })
  .superRefine((s, ctx) => {
    const { count, programmersPerTeam: p, designersPerTeam: d } = s.teams;
    if (p + d === 0) ctx.addIssue({ code: "custom", path: ["teams"], message: "Takım boş olamaz" });
    if (count * p > s.quotas.programmer || count * d > s.quotas.designer)
      ctx.addIssue({ code: "custom", path: ["teams"], message: "Takım kuralları kontenjanı aşıyor" });
  });

export type EventSettings = z.infer<typeof eventSettingsSchema>;

/** Yeni etkinlik için varsayılan (PDF örneği: 16 programcı + 8 tasarımcı, 8 takım). */
export const defaultEventSettings: EventSettings = {
  quotas: { programmer: 16, designer: 8 },
  application: {
    allowedEmailDomains: ["ogr.balikesir.edu.tr"],
    transcriptMaxMb: 10,
    allowUpdateUntilDeadline: true,
  },
  selection: {
    priorityGrades: [2, 3],
    gradePriorityBonus: 10,
    previouslyRejectedBonus: 5,
    invitationDays: 3,
  },
  attendance: { minRatePercent: 70, qrValiditySeconds: 60, lateAfterMinutes: 15, warnBelowPercent: 80 },
  creativeInputs: [
    { kind: "concept", count: 2 },
    { kind: "color", count: 2 },
    { kind: "sentence", count: 1 },
  ],
  teams: { count: 8, programmersPerTeam: 2, designersPerTeam: 1 },
  certificates: { participantMinAttendancePercent: 70, requireSubmission: true },
  reminders: { applicationHours: 24, invitationHours: 24, trainingHours: 24, submissionHours: 6, juryHours: 48 },
};
