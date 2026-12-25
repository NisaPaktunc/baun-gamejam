import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";
import {
  deleteChildSchema, eventCreateSchema, eventSettingsUpdateSchema, eventStatusSchema, eventUpdateSchema,
  faqSchema, formFieldSchema, phasesSchema, selectionCriteriaSchema, sponsorSchema, themeSchema,
} from "./event.schema";
import { defaultEventSettings, eventSettingsSchema } from "./settings.schema";

type Tx = Prisma.TransactionClient;

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ["PUBLISHED"],
  PUBLISHED: ["DRAFT", "ARCHIVED"],
  ARCHIVED: [],
};

/** Arşivlenmiş etkinlik değiştirilemez: geçmiş kayıtlar korunur (Gereksinim 18). */
async function loadEditable(tx: Tx, eventId: string) {
  const e = await tx.event.findUnique({ where: { id: eventId }, select: { id: true, status: true } });
  if (!e) throw new AppError("NOT_FOUND", "Etkinlik bulunamadı.");
  if (e.status === "ARCHIVED") throw new AppError("CONFLICT", "Arşivlenmiş etkinlik değiştirilemez.");
  return e;
}

/** Diğer modüller için aynı kural: arşivlenmiş etkinliğin takım, tema, puan ve seçim kayıtları değiştirilemez. */
export const assertEventWritable = (eventId: string) => loadEditable(db, eventId);

export async function createEvent(p: Principal | null, input: unknown) {
  authorize(p, "event.create");
  const data = eventCreateSchema.parse(input);
  return db.$transaction(async (tx) => {
    if (await tx.event.findUnique({ where: { slug: data.slug }, select: { id: true } }))
      throw new AppError("CONFLICT", "Bu kısa ad kullanımda.");
    const src = data.copyFromEventId
      ? await tx.event.findUnique({
          where: { id: data.copyFromEventId },
          include: { formFields: true, criteria: true, juryCriteria: true, faqs: true, awardCategories: true, emailTemplates: true, themes: { where: { isActive: true } } },
        })
      : null;
    if (data.copyFromEventId && !src) throw new AppError("NOT_FOUND", "Kopyalanacak etkinlik bulunamadı.");

    const strip = <T extends { id: string; eventId: string | null }>(rows: T[]) => rows.map((row) => {
      const { id: _id, eventId: _eventId, ...r } = row; // eslint-disable-line @typescript-eslint/no-unused-vars
      return r;
    });
    const t = src?.themes[0];
    const event = await tx.event.create({
      data: {
        slug: data.slug, name: data.name, year: data.year, description: data.description,
        location: data.location, contact: data.contact, rules: data.rules ?? src?.rules,
        settings: (src?.settings ?? defaultEventSettings) as Prisma.InputJsonValue,
        copiedFromId: src?.id,
        roles: { create: { userId: p.id, role: "ORGANIZER" } },
        ...(src && {
          formFields: { create: strip(src.formFields).map((f) => ({ ...f, options: f.options ?? undefined })) },
          criteria: { create: strip(src.criteria) },
          juryCriteria: { create: strip(src.juryCriteria) },
          faqs: { create: strip(src.faqs) },
          awardCategories: { create: strip(src.awardCategories) },
          emailTemplates: { create: strip(src.emailTemplates) },
        }),
        themes: t
          ? { create: { version: 1, isActive: true, primaryColor: t.primaryColor, secondaryColor: t.secondaryColor, fontFamily: t.fontFamily, layout: t.layout as Prisma.InputJsonValue, logoFileId: t.logoFileId, coverFileId: t.coverFileId, bgFileId: t.bgFileId } }
          : undefined,
      },
    });
    await audit({ actorId: p.id, eventId: event.id, action: src ? "event.copy" : "event.create", entity: "Event", entityId: event.id, meta: src ? { from: src.id } : undefined }, tx);
    return event;
  });
}

export async function updateEvent(p: Principal | null, input: unknown) {
  const { eventId, ...data } = eventUpdateSchema.parse(input);
  authorize(p, "event.manage", eventId);
  return db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    const e = await tx.event.update({ where: { id: eventId }, data });
    await audit({ actorId: p.id, eventId, action: "event.update", entity: "Event", entityId: eventId, meta: { fields: Object.keys(data) } }, tx);
    return e;
  });
}

export async function updateSettings(p: Principal | null, input: unknown) {
  const { eventId, settings } = eventSettingsUpdateSchema.parse(input);
  authorize(p, "event.manage", eventId);
  return db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    await tx.event.update({ where: { id: eventId }, data: { settings } });
    await audit({ actorId: p.id, eventId, action: "event.settings", entity: "Event", entityId: eventId }, tx);
  });
}

export async function setStatus(p: Principal | null, input: unknown) {
  const { eventId, status } = eventStatusSchema.parse(input);
  authorize(p, "event.manage", eventId);
  return db.$transaction(async (tx) => {
    const e = await tx.event.findUnique({ where: { id: eventId }, select: { status: true, _count: { select: { themes: { where: { isActive: true } } } } } });
    if (!e) throw new AppError("NOT_FOUND", "Etkinlik bulunamadı.");
    if (!ALLOWED_TRANSITIONS[e.status].includes(status)) throw new AppError("CONFLICT", `${e.status} → ${status} geçişi yapılamaz.`);
    if (status === "PUBLISHED" && e._count.themes === 0) throw new AppError("VALIDATION", "Yayınlamadan önce bir tema etkinleştirin.");
    // Koşullu güncelleme: eş zamanlı iki geçişten yalnızca biri uygulanır.
    const r = await tx.event.updateMany({ where: { id: eventId, status: e.status }, data: { status } });
    if (r.count !== 1) throw new AppError("CONFLICT", "Etkinlik durumu değişti, sayfayı yenileyin.");
    await audit({ actorId: p.id, eventId, action: "event.status", entity: "Event", entityId: eventId, meta: { from: e.status, to: status } }, tx);
  });
}

export async function setPhases(p: Principal | null, input: unknown) {
  const { eventId, phases } = phasesSchema.parse(input);
  authorize(p, "event.manage", eventId);
  return db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    await tx.eventPhase.deleteMany({ where: { eventId, type: { notIn: phases.map((x) => x.type) } } });
    for (const ph of phases)
      await tx.eventPhase.upsert({
        where: { eventId_type: { eventId, type: ph.type } },
        create: { eventId, ...ph },
        update: { startsAt: ph.startsAt, endsAt: ph.endsAt },
      });
    await audit({ actorId: p.id, eventId, action: "event.phases", entity: "Event", entityId: eventId }, tx);
  });
}

/** Tema/sponsor görseli: yükleyenin kendi görseli ya da etkinliğin önceki tema sürümünden taşınan görsel. */
async function assertOwnImages(p: Principal, ids: (string | undefined)[], eventId: string) {
  const files = [...new Set(ids.filter((x): x is string => !!x))];
  if (!files.length) return;
  const own = await db.fileObject.findMany({ where: { id: { in: files }, ownerId: p.id, visibility: "PUBLIC", mime: { startsWith: "image/" } }, select: { id: true } });
  const missing = files.filter((f) => !own.some((o) => o.id === f));
  for (const f of missing)
    if (!(await db.eventTheme.findFirst({ where: { eventId, OR: [{ logoFileId: f }, { coverFileId: f }, { bgFileId: f }] }, select: { id: true } }))) throw new AppError("VALIDATION", "Görsel geçersiz.");
}

/** Her kayıt yeni bir tema sürümü oluşturur; eski sürümler değişmez (geçmiş temalar korunur). */
export async function createThemeVersion(p: Principal | null, input: unknown, opts: { activate?: boolean } = {}) {
  const { eventId, ...t } = themeSchema.parse(input);
  authorize(p, "event.manage", eventId);
  await assertOwnImages(p, [t.logoFileId, t.coverFileId, t.bgFileId], eventId);
  return db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    const last = await tx.eventTheme.findFirst({ where: { eventId }, orderBy: { version: "desc" }, select: { version: true } });
    if (opts.activate) await tx.eventTheme.updateMany({ where: { eventId, isActive: true }, data: { isActive: false } });
    const theme = await tx.eventTheme.create({ data: { eventId, version: (last?.version ?? 0) + 1, isActive: !!opts.activate, ...t } });
    await audit({ actorId: p.id, eventId, action: "theme.create", entity: "EventTheme", entityId: theme.id, meta: { version: theme.version } }, tx);
    return theme;
  });
}

export async function activateTheme(p: Principal | null, eventId: string, version: number) {
  authorize(p, "event.manage", eventId);
  return db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    const t = await tx.eventTheme.findUnique({ where: { eventId_version: { eventId, version } } });
    if (!t) throw new AppError("NOT_FOUND", "Tema sürümü bulunamadı.");
    await tx.eventTheme.updateMany({ where: { eventId, isActive: true }, data: { isActive: false } });
    await tx.eventTheme.update({ where: { id: t.id }, data: { isActive: true } });
    await audit({ actorId: p.id, eventId, action: "theme.activate", entity: "EventTheme", entityId: t.id }, tx);
  });
}

export async function addFaq(p: Principal | null, input: unknown) {
  const { eventId, ...d } = faqSchema.parse(input);
  authorize(p, "event.manage", eventId);
  return db.$transaction(async (tx) => (await loadEditable(tx, eventId), tx.faqItem.create({ data: { eventId, ...d } })));
}

export async function addSponsor(p: Principal | null, input: unknown) {
  const { eventId, ...d } = sponsorSchema.parse(input);
  authorize(p, "event.manage", eventId);
  await assertOwnImages(p, [d.logoFileId], eventId);
  return db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    const s = await tx.sponsor.create({ data: { eventId, ...d } });
    await audit({ actorId: p.id, eventId, action: "sponsor.create", entity: "Sponsor", entityId: s.id }, tx);
    return s;
  });
}

/** Alt kayıt silme: kaydın gerçekten o etkinliğe ait olduğu where koşuluyla doğrulanır (IDOR yok). */
export async function removeFaq(p: Principal | null, input: unknown) {
  const { eventId, id } = deleteChildSchema.parse(input);
  authorize(p, "event.manage", eventId);
  await db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    const r = await tx.faqItem.deleteMany({ where: { id, eventId } });
    if (r.count === 0) throw new AppError("NOT_FOUND", "Kayıt bulunamadı.");
  });
}

export async function removeSponsor(p: Principal | null, input: unknown) {
  const { eventId, id } = deleteChildSchema.parse(input);
  authorize(p, "event.manage", eventId);
  await db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    const r = await tx.sponsor.deleteMany({ where: { id, eventId } });
    if (r.count === 0) throw new AppError("NOT_FOUND", "Kayıt bulunamadı.");
    await audit({ actorId: p.id, eventId, action: "sponsor.delete", entity: "Sponsor", entityId: id }, tx);
  });
}

/**
 * Başvuru değerlendirme kriterleri ve ağırlıkları (Gereksinim 04, 20).
 * Puanlama başladıktan sonra kriterler değiştirilemez: verilmiş puanların anlamı korunur.
 */
export async function setSelectionCriteria(p: Principal | null, input: unknown) {
  const { eventId, criteria } = selectionCriteriaSchema.parse(input);
  authorize(p, "event.manage", eventId);
  await db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    if (await tx.applicationScore.count({ where: { criterion: { eventId } } })) throw new AppError("CONFLICT", "Puanlama başladı; kriterler artık değiştirilemez.");
    await tx.selectionCriterion.deleteMany({ where: { eventId } });
    await tx.selectionCriterion.createMany({ data: criteria.map((c, order) => ({ eventId, ...c, order })) });
    await audit({ actorId: p.id, eventId, action: "selection.criteria", entity: "Event", entityId: eventId, meta: { count: criteria.length } }, tx);
  });
}

/** Etkinliğe özel ek başvuru alanı (dinamik form, Gereksinim 03). */
export async function addFormField(p: Principal | null, input: unknown) {
  const { eventId, ...f } = formFieldSchema.parse(input);
  authorize(p, "event.manage", eventId);
  return db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    if (await tx.applicationFormField.findUnique({ where: { eventId_key: { eventId, key: f.key } } })) throw new AppError("CONFLICT", "Bu anahtarla bir alan zaten var.");
    const order = await tx.applicationFormField.count({ where: { eventId } });
    const row = await tx.applicationFormField.create({ data: { eventId, ...f, options: f.type === "SELECT" ? f.options : undefined, order } });
    await audit({ actorId: p.id, eventId, action: "form.field_add", entity: "ApplicationFormField", entityId: row.id }, tx);
    return row;
  });
}

export async function removeFormField(p: Principal | null, input: unknown) {
  const { eventId, id } = deleteChildSchema.parse(input);
  authorize(p, "event.manage", eventId);
  await db.$transaction(async (tx) => {
    await loadEditable(tx, eventId);
    const r = await tx.applicationFormField.deleteMany({ where: { id, eventId } });
    if (r.count === 0) throw new AppError("NOT_FOUND", "Kayıt bulunamadı.");
    await audit({ actorId: p.id, eventId, action: "form.field_remove", entity: "ApplicationFormField", entityId: id }, tx);
  });
}

/** Ayarlar ekranı: tema sürümleri, SSS, sponsorlar, kriterler, dinamik alanlar (yalnızca yöneticiler). */
export async function eventConfig(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  const [event, themes, faqs, sponsors, criteria, formFields, scored] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: eventId }, select: { name: true, description: true, location: true, contact: true, rules: true } }),
    db.eventTheme.findMany({ where: { eventId }, orderBy: { version: "desc" }, select: { version: true, isActive: true, primaryColor: true, secondaryColor: true, fontFamily: true, layout: true, logoFileId: true, coverFileId: true, bgFileId: true, createdAt: true } }),
    db.faqItem.findMany({ where: { eventId }, orderBy: { order: "asc" }, select: { id: true, question: true, answer: true } }),
    db.sponsor.findMany({ where: { eventId }, orderBy: { name: "asc" }, select: { id: true, name: true, url: true, category: true, cashAmount: true, inKindNote: true, logoFileId: true } }),
    db.selectionCriterion.findMany({ where: { eventId }, orderBy: { order: "asc" }, select: { name: true, weight: true, maxScore: true } }),
    db.applicationFormField.findMany({ where: { eventId }, orderBy: { order: "asc" }, select: { id: true, key: true, label: true, type: true, required: true, options: true } }),
    db.applicationScore.count({ where: { criterion: { eventId } } }),
  ]);
  return {
    event, themes, faqs, formFields, criteriaLocked: scored > 0,
    sponsors: sponsors.map((x) => ({ ...x, cashAmount: x.cashAmount == null ? null : Number(x.cashAmount) })),
    criteria: criteria.map((c) => ({ ...c, weight: Number(c.weight) })),
  };
}

/**
 * Herkese açık etkinlik sayfası. Taslak yalnızca yetkiliye görünür (ön izleme).
 * previewVersion ile yetkili, henüz aktif olmayan tema sürümünü görebilir.
 */
export async function getEventPage(p: Principal | null, slug: string, previewVersion?: number) {
  const e = await db.event.findUnique({
    where: { slug },
    select: {
      id: true, slug: true, name: true, year: true, description: true, location: true, contact: true, rules: true, status: true,
      phases: { orderBy: { startsAt: "asc" }, select: { type: true, startsAt: true, endsAt: true } },
      faqs: { orderBy: { order: "asc" }, select: { id: true, question: true, answer: true } },
      sponsors: { select: { id: true, name: true, url: true, category: true, logoFileId: true } },
    },
  });
  const privileged = !!e && can(p, "event.view_private", e.id);
  if (!e || (e.status === "DRAFT" && !privileged)) throw new AppError("NOT_FOUND", "Etkinlik bulunamadı.");
  const theme = await db.eventTheme.findFirst({
    where: previewVersion && privileged ? { eventId: e.id, version: previewVersion } : { eventId: e.id, isActive: true },
    select: { version: true, primaryColor: true, secondaryColor: true, fontFamily: true, layout: true, logoFileId: true, coverFileId: true, bgFileId: true },
  });
  return { ...e, theme, isPreview: !!previewVersion && privileged };
}

export async function listPublicEvents(filter: { year?: number; archived?: boolean } = {}) {
  return db.event.findMany({
    where: { status: filter.archived ? "ARCHIVED" : { in: ["PUBLISHED", "ARCHIVED"] }, ...(filter.year && { year: filter.year }) },
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    select: { id: true, slug: true, name: true, year: true, status: true, themes: { where: { isActive: true }, select: { primaryColor: true, coverFileId: true } } },
  });
}

/** Başvurusu şu an açık, yayınlanmış etkinlikler (herkese açık; ana sayfa ve /basvuru için). */
export async function listOpenApplicationEvents(now = new Date()) {
  return db.event.findMany({
    where: { status: "PUBLISHED", phases: { some: { type: "APPLICATION", startsAt: { lte: now }, endsAt: { gte: now } } } },
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    select: {
      id: true, slug: true, name: true, year: true, location: true, description: true,
      phases: { where: { type: "APPLICATION" }, select: { endsAt: true } },
      themes: { where: { isActive: true }, select: { primaryColor: true } },
    },
  });
}

export function parseSettings(raw: unknown) {
  return eventSettingsSchema.parse(raw);
}

/** Kullanıcının yönetebildiği etkinlikler: sistem yöneticisi hepsini, organizatör yalnızca kendi etkinliklerini görür. */
export async function managedEvents(p: Principal | null) {
  requireAuth(p);
  const all = can(p, "system.manage");
  const ids = p.roles.filter((r) => r.eventId && can(p, "event.manage", r.eventId)).map((r) => r.eventId as string);
  if (!all && !ids.length) return [];
  return db.event.findMany({
    where: all ? {} : { id: { in: ids } },
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    select: { id: true, slug: true, name: true, year: true, status: true, _count: { select: { applications: true, teams: true } } },
  });
}

/** Yönetim ekranı için etkinlik (yetki yoksa bulunamadı gibi davranır; varlığı sızdırmaz). */
export async function eventForManage(p: Principal | null, slug: string) {
  requireAuth(p);
  const e = await db.event.findUnique({ where: { slug }, select: { id: true, slug: true, name: true, year: true, status: true, settings: true, phases: { orderBy: { startsAt: "asc" }, select: { type: true, startsAt: true, endsAt: true } } } });
  if (!e || !can(p, "event.manage", e.id)) throw new AppError("NOT_FOUND", "Etkinlik bulunamadı.");
  return { ...e, settings: parseSettings(e.settings) };
}
