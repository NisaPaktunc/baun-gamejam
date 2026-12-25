import { z } from "zod";

const id = z.string().cuid();
export const staffSchema = z.array(z.object({ userId: id, role: z.enum(["INSTRUCTOR", "ASSISTANT"]) })).max(10);

export const sessionCreateSchema = z.object({
  eventId: id,
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().max(3000).optional(),
  location: z.string().trim().min(2).max(150),
  startsAt: z.coerce.date(),
  plannedMinutes: z.number().int().min(15).max(720),
  staff: staffSchema.default([]),
});
export const sessionUpdateSchema = sessionCreateSchema.omit({ eventId: true }).partial().extend({
  sessionId: id,
  staff: staffSchema.optional(), // varsayılan [] burada geçerli olsaydı görevli gönderilmeyen her güncelleme ekibi silerdi
});

export const materialSchema = z
  .object({
    sessionId: id,
    title: z.string().trim().min(2).max(150),
    kind: z.enum(["NOTE", "SLIDES", "PDF", "SOURCE", "VIDEO", "LINK"]),
    fileId: id.optional(),
    url: z.string().url().max(500).refine((u) => u.startsWith("https://"), "https bağlantısı girin").optional(),
  })
  .refine((m) => !!m.fileId !== !!m.url, "Bir bağlantı yazın ya da dosya seçin.");

export const questionSchema = z.object({ sessionId: id, body: z.string().trim().min(3).max(2000) });
export const answerSchema = z.object({ questionId: id, answer: z.string().trim().min(1).max(4000) });
export const feedbackSchema = z.object({ sessionId: id, rating: z.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional() });

export const feeRateSchema = z.object({
  eventId: id,
  staffRole: z.enum(["INSTRUCTOR", "ASSISTANT"]),
  hourlyRate: z.number().min(0).max(100000),
  userId: id.optional(),
  sessionId: id.optional(),
});
export const approveDurationSchema = z.object({ sessionId: id, actualMinutes: z.number().int().min(0).max(720) });
export const correctionSchema = z.object({ payoutId: id, newMinutes: z.number().int().min(0).max(720), reason: z.string().trim().min(5).max(500) });
export const payoutStatusSchema = z.object({ payoutId: id, status: z.enum(["APPROVED", "PAID"]), paidAt: z.coerce.date().optional(), note: z.string().trim().max(500).optional() });

export const markSchema = z.object({
  sessionId: id,
  userId: id,
  status: z.enum(["PRESENT", "LATE", "EXCUSED", "ABSENT"]),
  reason: z.string().trim().max(300).optional(),
});
export const qrCheckInSchema = z.object({ code: z.string().min(20).max(200) });
