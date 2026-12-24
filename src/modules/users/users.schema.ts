import { z } from "zod";

export const roleEnum = z.enum(["SYSTEM_ADMIN", "ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY", "PARTICIPANT", "APPLICANT"]);
export const roleChangeSchema = z.object({ userId: z.string().cuid(), role: roleEnum, eventId: z.string().cuid().nullable() });
export const STAFF_ROLES = ["ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY"] as const;
export const staffInviteSchema = z.object({
  eventId: z.string().cuid(),
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta girin").max(200),
  fullName: z.string().trim().min(3).max(100),
  role: z.enum(STAFF_ROLES),
});
export const setActiveSchema = z.object({ userId: z.string().cuid(), active: z.boolean() });
export const profileSchema = z.object({
  fullName: z.string().trim().min(3).max(100),
  phone: z.string().trim().regex(/^\+?[0-9 ]{10,15}$/, "Geçerli bir telefon girin").optional().or(z.literal("")),
  bio: z.string().trim().max(500).optional(),
});
