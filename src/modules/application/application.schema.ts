import { z } from "zod";
import { ARCHETYPE_KEYS } from "@/modules/team/archetypes";

const optionalUrl = z.string().trim().url().max(300).refine((u) => /^https?:\/\//.test(u), "http(s) bağlantısı girin").optional().or(z.literal("").transform(() => undefined));

export const applicationSchema = z.object({
  eventId: z.string().cuid(),
  studentNo: z.string().trim().regex(/^\d{9,12}$/, "Öğrenci numarası 9-12 haneli olmalı"),
  fullName: z.string().trim().min(3).max(100),
  phone: z.string().trim().regex(/^(\+90|0)?5\d{9}$/, "Geçerli bir cep telefonu girin"),
  departmentId: z.string().cuid(),
  grade: z.coerce.number().int().min(1).max(6),
  gpa: z.coerce.number().min(0).max(4),
  category: z.enum(["PROGRAMMER", "DESIGNER"]),
  flexibleRole: z.boolean().default(false),
  skillLevel: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  primaryArchetype: z.enum(ARCHETYPE_KEYS).optional(),
  secondaryArchetype: z.enum(ARCHETYPE_KEYS).optional(),
  teamFitConsent: z.boolean().default(false),
  transcriptFileId: z.string().cuid(),
  githubUrl: optionalUrl.refine((u) => !u || /^https:\/\/github\.com\/[A-Za-z0-9-]{1,39}\/?$/.test(u), "GitHub profil bağlantısı girin"),
  portfolioUrl: optionalUrl,
  experience: z.string().trim().max(2000).optional(),
  technologies: z.string().trim().max(500).optional(),
  motivation: z.string().trim().max(2000).optional(),
  extra: z.record(z.string(), z.string().max(2000)).optional(),
});

/** Girişsiz başvuru: başvuru alanlarına ek olarak e-posta (şifre yok; transkript dosyası ayrıca gelir). */
export const guestApplicationSchema = applicationSchema.omit({ transcriptFileId: true }).extend({
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta girin").max(254),
});

export const listFilterSchema = z.object({
  eventId: z.string().cuid(),
  status: z.enum(["SUBMITTED", "UNDER_REVIEW", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"]).optional(),
  category: z.enum(["PROGRAMMER", "DESIGNER"]).optional(),
  grade: z.coerce.number().int().min(1).max(6).optional(),
  departmentId: z.string().cuid().optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["submittedAt", "finalScore", "gpa"]).default("submittedAt"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
});

export const scoreSchema = z.object({
  applicationId: z.string().cuid(),
  scores: z.array(z.object({ criterionId: z.string().cuid(), score: z.number().min(0) })).min(1),
  note: z.string().trim().max(2000).optional(),
});

export const decisionSchema = z.object({
  applicationId: z.string().cuid(),
  decision: z.enum(["ACCEPTED", "WAITLISTED", "REJECTED"]),
  reason: z.string().trim().min(5, "Gerekçe en az 5 karakter").max(1000),
});
