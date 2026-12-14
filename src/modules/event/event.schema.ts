import { z } from "zod";
import { eventSettingsSchema } from "./settings.schema";

const id = z.string().cuid();
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Renk #RRGGBB biçiminde olmalı");

export const eventCreateSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Yalnızca küçük harf, rakam ve tire").min(3).max(60),
  name: z.string().trim().min(3).max(120),
  year: z.number().int().min(2000).max(2100),
  description: z.string().trim().min(1).max(5000),
  location: z.string().trim().max(200).optional(),
  contact: z.string().trim().max(200).optional(),
  rules: z.string().trim().max(10000).optional(),
  copyFromEventId: id.optional(),
});

export const eventUpdateSchema = eventCreateSchema.omit({ copyFromEventId: true, slug: true }).partial().extend({ eventId: id });
export const eventSettingsUpdateSchema = z.object({ eventId: id, settings: eventSettingsSchema });
export const eventStatusSchema = z.object({ eventId: id, status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]) });

export const phasesSchema = z.object({
  eventId: id,
  phases: z
    .array(z.object({ type: z.enum(["APPLICATION", "TRAINING", "JAM", "RESULTS"]), startsAt: z.coerce.date(), endsAt: z.coerce.date() }))
    .max(4)
    .refine((ps) => ps.every((p) => p.startsAt < p.endsAt), "Bitiş başlangıçtan sonra olmalı")
    .refine((ps) => new Set(ps.map((p) => p.type)).size === ps.length, "Her aşama bir kez tanımlanır"),
});

export const themeSchema = z.object({
  eventId: id,
  primaryColor: hex,
  secondaryColor: hex,
  fontFamily: z.enum(["Inter", "Poppins", "Space Grotesk", "Nunito", "Merriweather", "JetBrains Mono"]),
  logoFileId: id.optional(),
  coverFileId: id.optional(),
  bgFileId: id.optional(),
  layout: z.object({
    sections: z.array(z.enum(["hero", "countdown", "about", "schedule", "instructors", "organizers", "sponsors", "faq", "games", "gallery"])).min(1),
    heroStyle: z.enum(["centered", "split", "fullbleed"]),
  }),
});

export const faqSchema = z.object({ eventId: id, question: z.string().trim().min(3).max(300), answer: z.string().trim().min(1).max(3000), order: z.number().int().min(0).default(0) });
export const sponsorSchema = z.object({
  eventId: id,
  name: z.string().trim().min(1).max(120),
  url: z.string().url().max(300).optional(),
  category: z.string().trim().min(1).max(60),
  cashAmount: z.number().min(0).max(1e9).optional(),
  inKindNote: z.string().trim().max(500).optional(),
  logoFileId: id.optional(),
});
export const deleteChildSchema = z.object({ eventId: id, id });

export const selectionCriteriaSchema = z.object({
  eventId: id,
  criteria: z.array(z.object({ name: z.string().trim().min(2).max(80), weight: z.number().positive().max(100), maxScore: z.number().int().min(1).max(100) })).min(1).max(8)
    .refine((cs) => new Set(cs.map((c) => c.name.toLocaleLowerCase("tr"))).size === cs.length, "Kriter adları benzersiz olmalı"),
});

export const formFieldSchema = z.object({
  eventId: id,
  key: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{1,39}$/, "Anahtar küçük harf, rakam ve alt çizgi olmalı"),
  label: z.string().trim().min(2).max(120),
  type: z.enum(["TEXT", "TEXTAREA", "NUMBER", "URL", "SELECT"]),
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
}).refine((f) => f.type !== "SELECT" || (f.options?.length ?? 0) >= 2, { message: "Seçim alanı için en az iki seçenek girin", path: ["options"] });
