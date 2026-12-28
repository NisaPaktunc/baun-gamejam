import { applicationFilter } from "@/modules/report/report.service";
import { Prisma, type Category } from "@/generated/prisma/client";
import { fetchGithubSnapshot } from "./github";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { authorize, requireAuth, type Principal } from "@/lib/authz";
import { assertEventWritable, parseSettings } from "@/modules/event/event.service";
import { enqueueEmail } from "@/modules/notify/outbox";
import { applicationSchema, decisionSchema, guestApplicationSchema, listFilterSchema, scoreSchema } from "./application.schema";
import { rateLimit } from "@/lib/rate-limit";
import { storeValidatedFile, uploadFile } from "@/modules/files/files.service";
import { issueToken } from "@/modules/auth/token.repo";
import { applicationIdFromTrackToken, statusUrl, trackToken } from "./track";

type Tx = Prisma.TransactionClient;

/**
 * Takım uyumu alanları: karakterler yalnızca açık rıza ile saklanır; iki karakter farklı olmalı.
 * Rıza yoksa karakter verisi hiç yazılmaz (KVKK: amaçla sınırlı, açık rızaya dayalı).
 */
function teamFitFields<T extends { primaryArchetype?: string; secondaryArchetype?: string; teamFitConsent: boolean }>(d: T) {
  const { teamFitConsent, primaryArchetype, secondaryArchetype, ...rest } = d;
  if ((primaryArchetype || secondaryArchetype) && !teamFitConsent) throw new AppError("VALIDATION", "Karakter seçimini kullanabilmemiz için açık rıza kutusunu işaretle ya da seçimi boş bırak.");
  if (primaryArchetype && primaryArchetype === secondaryArchetype) throw new AppError("VALIDATION", "İki farklı karakter seç.");
  if (!primaryArchetype && secondaryArchetype) throw new AppError("VALIDATION", "Önce \"asıl ben\" karakterini seç.");
  const keep = teamFitConsent && !!primaryArchetype;
  return { ...rest, primaryArchetype: keep ? primaryArchetype : null, secondaryArchetype: keep ? secondaryArchetype ?? null : null, teamFitConsentAt: keep ? new Date() : null };
}
const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

async function openApplicationEvent(tx: Pick<Tx, "event">, eventId: string) {
  const e = await tx.event.findUnique({ where: { id: eventId }, include: { phases: { where: { type: "APPLICATION" } }, formFields: true } });
  if (!e || e.status !== "PUBLISHED") throw new AppError("NOT_FOUND", "Etkinlik bulunamadı.");
  const ph = e.phases[0];
  const now = new Date();
  if (!ph || now < ph.startsAt || now > ph.endsAt) throw new AppError("CONFLICT", "Başvuru dönemi açık değil.");
  return { event: e, settings: parseSettings(e.settings) };
}

type FormFieldRow = { key: string; label: string; type: string; required: boolean; options: unknown };

/** Etkinliğe özel ek alanlar: zorunluluk ve seçenek kontrolü; tanımsız anahtarlar atılır. */
function checkExtra(fields: FormFieldRow[], extra: Record<string, string> | undefined) {
  const out: Record<string, string> = {};
  for (const f of fields) {
    const v = extra?.[f.key]?.trim();
    if (!v) {
      if (f.required) throw new AppError("VALIDATION", `"${f.label}" alanı zorunlu.`);
      continue;
    }
    if (f.type === "SELECT" && Array.isArray(f.options) && !f.options.includes(v)) throw new AppError("VALIDATION", `"${f.label}" için geçerli bir seçenek seçin.`);
    if (f.type === "NUMBER" && Number.isNaN(Number(v.replace(",", ".")))) throw new AppError("VALIDATION", `"${f.label}" sayı olmalı.`);
    if (f.type === "URL" && !/^https?:\/\/\S+$/.test(v)) throw new AppError("VALIDATION", `"${f.label}" http(s) bağlantısı olmalı.`);
    out[f.key] = v;
  }
  return out;
}

/** Transkript: başvuranın kendi PDF'i olmalı ve etkinliğin boyut sınırını aşmamalı. */
async function checkTranscript(tx: Tx, fileId: string, ownerId: string, maxMb: number) {
  const file = await tx.fileObject.findFirst({ where: { id: fileId, ownerId, mime: "application/pdf" } });
  if (!file) throw new AppError("VALIDATION", "Transkript dosyası geçersiz.");
  if (file.size > maxMb * 1024 * 1024) throw new AppError("VALIDATION", "Transkript boyutu sınırı aşıyor.");
}

/** Başvuru: yalnızca doğrulanmış üniversite e-postası; dosya sahipliği ve boyutu; dinamik zorunlu alanlar. */
export async function submitApplication(p: Principal | null, input: unknown) {
  requireAuth(p);
  const data = teamFitFields(applicationSchema.parse(input));
  const user = await db.user.findUniqueOrThrow({ where: { id: p.id }, select: { email: true, emailVerifiedAt: true } });
  try {
    return await db.$transaction(async (tx) => {
      const { event, settings } = await openApplicationEvent(tx, data.eventId);
      const domain = user.email.split("@")[1];
      if (!user.emailVerifiedAt || !settings.application.allowedEmailDomains.includes(domain))
        throw new AppError("FORBIDDEN", "Yalnızca doğrulanmış üniversite e-postası ile başvurulabilir.");
      await checkTranscript(tx, data.transcriptFileId, p.id, settings.application.transcriptMaxMb);
      const extra = checkExtra(event.formFields, data.extra);

      const app = await tx.application.create({
        data: { ...data, extra, email: user.email, userId: p.id, gpa: new Prisma.Decimal(data.gpa.toFixed(2)) },
        select: { id: true, status: true },
      });
      await enqueueEmail(user.email, "application.received", { name: data.fullName, event: event.name, url: statusUrl(app.id, true) }, tx, event.id);
      await audit({ actorId: p.id, eventId: event.id, action: "application.submit", entity: "Application", entityId: app.id }, tx);
      return app;
    });
  } catch (e) {
    if (isUnique(e)) throw new AppError("CONFLICT", "Bu etkinliğe bu hesap veya öğrenci numarasıyla zaten başvuru yapılmış.");
    throw e;
  }
}

/**
 * Girişsiz başvuru: ziyaretçiden şifre istenmez. E-postaya bağlı, şifresiz (giriş yapamayan) bir başvuru
 * sahibi kaydı, transkript ve başvuru tek transaction'da oluşturulur. Giriş yalnızca kabul edilenlere açılır:
 * kabulde aktivasyon bağlantısı gider (acceptInTx), şifre o zaman belirlenir ve e-posta o zaman doğrulanır.
 */
export async function submitGuestApplication(input: unknown, transcript: { name: string; data: Buffer } | null, meta: { ip?: string | null }) {
  await rateLimit(`guest-apply:${meta.ip ?? "?"}`, 10, 3600);
  const { email, ...data } = teamFitFields(guestApplicationSchema.parse(input));
  if (!transcript || transcript.data.length === 0) throw new AppError("VALIDATION", "Transkript (PDF) yükleyin.");
  const { settings } = await openApplicationEvent(db, data.eventId);
  if (!settings.application.allowedEmailDomains.includes(email.split("@")[1]))
    throw new AppError("VALIDATION", `Başvuru için üniversite e-postanı kullan (@${settings.application.allowedEmailDomains.join(", @")}).`);
  if (transcript.data.length > settings.application.transcriptMaxMb * 1024 * 1024) throw new AppError("VALIDATION", "Transkript boyutu sınırı aşıyor.");
  const existing = await db.user.findUnique({ where: { email }, select: { id: true, passwordHash: true } });
  if (existing?.passwordHash) throw new AppError("CONFLICT", "Bu e-postanın bir hesabı var. Giriş yapıp başvurunu oradan gönder.");
  const stored = await storeValidatedFile("transcript", transcript);
  try {
    return await db.$transaction(async (tx) => {
      const { event } = await openApplicationEvent(tx, data.eventId);
      const extra = checkExtra(event.formFields, data.extra);
      // Önceki yıllarda şifresiz başvurmuş kişi aynı kayıtla yeniden başvurabilir.
      const userId = existing?.id ?? (await tx.user.create({ data: { email, fullName: data.fullName, roles: { create: { role: "APPLICANT" } } }, select: { id: true } })).id;
      const file = await tx.fileObject.create({ data: stored.record(userId), select: { id: true } });
      const app = await tx.application.create({
        data: { ...data, extra, email, userId, transcriptFileId: file.id, gpa: new Prisma.Decimal(data.gpa.toFixed(2)) },
        select: { id: true, status: true },
      });
      await enqueueEmail(email, "application.received", { name: data.fullName, event: event.name, url: statusUrl(app.id, false) }, tx, event.id);
      if (!existing) await audit({ actorId: userId, action: "user.register_guest", entity: "User", entityId: userId, ip: meta.ip }, tx);
      await audit({ actorId: userId, eventId: event.id, action: "application.submit_guest", entity: "Application", entityId: app.id }, tx);
      return { ...app, eventSlug: event.slug, trackToken: trackToken(app.id) };
    });
  } catch (e) {
    await stored.remove();
    if (isUnique(e)) throw new AppError("CONFLICT", "Bu e-posta veya öğrenci numarasıyla bu etkinliğe zaten başvuru yapılmış.");
    throw e;
  }
}

/** Süre içinde güncelleme: yalnızca sahibi, yalnızca karar verilmemiş başvuru. */
export async function updateMyApplication(p: Principal | null, applicationId: string, input: unknown) {
  requireAuth(p);
  const data = teamFitFields(applicationSchema.parse(input));
  return db.$transaction(async (tx) => {
    const app = await tx.application.findFirst({ where: { id: applicationId, userId: p.id } });
    if (!app) throw new AppError("NOT_FOUND", "Başvuru bulunamadı.");
    const { event, settings } = await openApplicationEvent(tx, app.eventId);
    if (!settings.application.allowUpdateUntilDeadline || app.status !== "SUBMITTED") throw new AppError("CONFLICT", "Başvuru artık güncellenemez.");
    if (data.eventId !== app.eventId) throw new AppError("VALIDATION", "Etkinlik değiştirilemez.");
    await checkTranscript(tx, data.transcriptFileId, p.id, settings.application.transcriptMaxMb);
    const { eventId: _e, ...rest } = data; // eslint-disable-line @typescript-eslint/no-unused-vars
    const r = await tx.application.updateMany({
      where: { id: app.id, version: app.version, status: "SUBMITTED" },
      data: { ...rest, extra: checkExtra(event.formFields, rest.extra), gpa: new Prisma.Decimal(rest.gpa.toFixed(2)), version: { increment: 1 } },
    });
    if (r.count !== 1) throw new AppError("CONFLICT", "Başvuru başka bir oturumda değişti, sayfayı yenileyin.");
  });
}

/** Takip bağlantısının sahibi: yalnızca o başvuru. Hesabı (şifresi) olan kişi bağlantıyla değil giriş yaparak işlem yapar. */
async function trackedApplication(token: string) {
  const id = applicationIdFromTrackToken(token);
  const app = id ? await db.application.findUnique({ where: { id }, select: { id: true, userId: true, transcriptFileId: true, status: true, submittedAt: true, category: true, fullName: true, event: { select: { slug: true, name: true, status: true } }, invitation: { select: { status: true, deadline: true } }, user: { select: { passwordHash: true, isActive: true } } } }) : null;
  if (!app || !app.user.isActive) throw new AppError("NOT_FOUND", "Başvuru bulunamadı.");
  return { ...app, hasAccount: !!app.user.passwordHash, owner: { id: app.userId, roles: [] } satisfies Principal };
}

/** Girişsiz başvuru takibi: durum her zaman, form (kişisel veri) yalnızca hesabı olmayan sahibine ve düzenleme açıkken döner. */
export async function trackApplication(token: string) {
  const app = await trackedApplication(token);
  const form = !app.hasAccount && app.event.status === "PUBLISHED" ? await applicationFormContext(app.owner, app.event.slug) : null;
  return {
    status: app.status, category: app.category, submittedAt: app.submittedAt, firstName: app.fullName.split(" ")[0],
    event: { name: app.event.name, slug: app.event.slug }, invitation: app.invitation, hasAccount: app.hasAccount,
    form: form?.canEdit ? form : null,
  };
}

/** Takip bağlantısıyla güncelleme: kurallar (süre, durum, dosya sahipliği) girişli güncellemeyle aynıdır. */
export async function updateTrackedApplication(token: string, input: Record<string, unknown>, transcript: { name: string; data: Buffer } | null, meta: { ip?: string | null }) {
  await rateLimit(`guest-apply:${meta.ip ?? "?"}`, 10, 3600);
  const app = await trackedApplication(token);
  if (app.hasAccount) throw new AppError("FORBIDDEN", "Bu başvurunun bir hesabı var. Giriş yapıp panelden düzenle.");
  const transcriptFileId = transcript ? (await uploadFile(app.owner, "transcript", transcript)).id : app.transcriptFileId;
  await updateMyApplication(app.owner, app.id, { ...input, transcriptFileId });
}

export async function myApplications(p: Principal | null) {
  requireAuth(p);
  return db.application.findMany({
    where: { userId: p.id },
    select: { id: true, status: true, category: true, submittedAt: true, event: { select: { name: true, slug: true, year: true } }, invitation: { select: { status: true, deadline: true } } },
    orderBy: { submittedAt: "desc" },
  });
}

// ───────────── Değerlendirme ─────────────

export async function listApplications(p: Principal | null, input: unknown) {
  const f = listFilterSchema.parse(input);
  authorize(p, "application.review", f.eventId);
  const where: Prisma.ApplicationWhereInput = {
    eventId: f.eventId, status: f.status, category: f.category, grade: f.grade, departmentId: f.departmentId,
    ...(f.q && { OR: [{ fullName: { contains: f.q, mode: "insensitive" } }, { studentNo: { contains: f.q } }] }),
  };
  const [total, items] = await Promise.all([
    db.application.count({ where }),
    db.application.findMany({
      where,
      orderBy: f.sort === "submittedAt" ? { submittedAt: "desc" } : { [f.sort]: { sort: "desc", nulls: "last" } },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      select: {
        id: true, fullName: true, studentNo: true, grade: true, gpa: true, category: true, status: true, isReserve: true,
        finalScore: true, githubUrl: true, portfolioUrl: true, transcriptFileId: true, submittedAt: true,
        experience: true, technologies: true, motivation: true, extra: true, githubSnapshot: true, flexibleRole: true, skillLevel: true,
        department: { select: { name: true, faculty: { select: { name: true } } } },
      },
    }),
  ]);
  const prev = await previousRejections(f.eventId, items.map((i) => i.studentNo));
  return { total, page: f.page, pageSize: f.pageSize, items: items.map((i) => ({ ...i, previouslyRejected: prev.has(i.studentNo) })) };
}

/** Önceki yıllarda (başka etkinlikte) reddedilenler öğrenci numarasıyla tespit edilir (kabul testi 03). */
export async function previousRejections(eventId: string, studentNos: string[]) {
  const rows = await db.application.findMany({
    where: { studentNo: { in: studentNos }, eventId: { not: eventId }, status: "REJECTED" },
    select: { studentNo: true },
  });
  return new Set(rows.map((r) => r.studentNo));
}

/** Organizatör bağımsız puan verir; başkasının puanını göremez/değiştiremez. */
export async function scoreApplication(p: Principal | null, input: unknown) {
  requireAuth(p);
  const d = scoreSchema.parse(input);
  const app = await db.application.findUnique({ where: { id: d.applicationId }, select: { eventId: true, status: true } });
  if (!app) throw new AppError("NOT_FOUND", "Başvuru bulunamadı.");
  authorize(p, "application.review", app.eventId);
  if (!["SUBMITTED", "UNDER_REVIEW"].includes(app.status)) throw new AppError("CONFLICT", "Karar verilmiş başvuru puanlanamaz.");
  const criteria = await db.selectionCriterion.findMany({ where: { eventId: app.eventId } });
  await db.$transaction(async (tx) => {
    for (const s of d.scores) {
      const c = criteria.find((x) => x.id === s.criterionId);
      if (!c) throw new AppError("VALIDATION", "Geçersiz kriter.");
      if (s.score > c.maxScore) throw new AppError("VALIDATION", `${c.name} için en fazla ${c.maxScore} puan verilebilir.`);
      await tx.applicationScore.upsert({
        where: { applicationId_criterionId_reviewerId: { applicationId: d.applicationId, criterionId: c.id, reviewerId: p.id } },
        create: { applicationId: d.applicationId, criterionId: c.id, reviewerId: p.id, score: s.score },
        update: { score: s.score },
      });
    }
    if (d.note !== undefined)
      await tx.reviewerNote.upsert({
        where: { applicationId_reviewerId: { applicationId: d.applicationId, reviewerId: p.id } },
        create: { applicationId: d.applicationId, reviewerId: p.id, note: d.note },
        update: { note: d.note },
      });
    await tx.application.updateMany({ where: { id: d.applicationId, status: "SUBMITTED" }, data: { status: "UNDER_REVIEW" } });
  });
}

/** Saf hesaplama (birim testli): ağırlıklı ortalama 0-100 + öncelik bonusları. */
export function computeScore(
  criteria: { id: string; weight: number; maxScore: number }[],
  scores: { criterionId: string; score: number }[],
  bonus: { grade: number; priorityGrades: number[]; gradeBonus: number; previouslyRejected: boolean; rejectedBonus: number },
) {
  const totalW = criteria.reduce((s, c) => s + c.weight, 0);
  let base = 0;
  if (totalW > 0)
    for (const c of criteria) {
      const xs = scores.filter((s) => s.criterionId === c.id).map((s) => s.score);
      if (xs.length) base += (c.weight / totalW) * (xs.reduce((a, b) => a + b, 0) / xs.length / c.maxScore) * 100;
    }
  if (bonus.priorityGrades.includes(bonus.grade)) base += bonus.gradeBonus;
  if (bonus.previouslyRejected) base += bonus.rejectedBonus;
  return Math.round(base * 100) / 100;
}

export async function computeRanking(p: Principal | null, eventId: string) {
  authorize(p, "application.review", eventId);
  const event = await db.event.findUniqueOrThrow({ where: { id: eventId }, include: { criteria: true } });
  const s = parseSettings(event.settings);
  const apps = await db.application.findMany({
    where: { eventId, status: { in: ["SUBMITTED", "UNDER_REVIEW", "WAITLISTED"] } },
    select: { id: true, studentNo: true, grade: true, gpa: true, category: true, submittedAt: true, scores: { select: { criterionId: true, score: true } } },
  });
  const prev = await previousRejections(eventId, apps.map((a) => a.studentNo));
  const crit = event.criteria.map((c) => ({ id: c.id, weight: Number(c.weight), maxScore: c.maxScore }));
  const scored = apps.map((a) => ({
    ...a,
    finalScore: computeScore(crit, a.scores.map((x) => ({ criterionId: x.criterionId, score: Number(x.score) })), {
      grade: a.grade, priorityGrades: s.selection.priorityGrades, gradeBonus: s.selection.gradePriorityBonus,
      previouslyRejected: prev.has(a.studentNo), rejectedBonus: s.selection.previouslyRejectedBonus,
    }),
  }));
  // Eşitlikte: yüksek GNO, sonra erken başvuru.
  scored.sort((a, b) => b.finalScore - a.finalScore || Number(b.gpa) - Number(a.gpa) || a.submittedAt.getTime() - b.submittedAt.getTime());
  await db.$transaction(scored.map((a) => db.application.update({ where: { id: a.id }, data: { finalScore: a.finalScore } })));
  const by = (c: Category) => scored.filter((a) => a.category === c).map((a) => ({ id: a.id, finalScore: a.finalScore }));
  return { PROGRAMMER: by("PROGRAMMER"), DESIGNER: by("DESIGNER") };
}

// ───────────── Kabul ve davet ─────────────

/**
 * Kontenjan kontrollü kabul. Etkinlik satırı FOR UPDATE ile kilitlenir:
 * son kontenjan için eş zamanlı iki kabul kotayı aşamaz (kabul testi 02).
 * E-posta outbox'a aynı transaction'da yazılır; gönderim hatası kabulü geri almaz (kabul testi 04).
 */
async function acceptInTx(tx: Tx, appId: string, actorId: string | null, reason: string | null, manual: boolean) {
  // Önce kilit, sonra okuma: durum ve kontenjan kilit altındaki güncel veriden değerlendirilir.
  await tx.$queryRaw`SELECT e.id FROM "Event" e JOIN "Application" a ON a."eventId" = e.id WHERE a.id = ${appId} FOR UPDATE OF e`;
  const app = await tx.application.findUniqueOrThrow({ where: { id: appId }, include: { event: true } });
  if (["ACCEPTED", "WITHDRAWN"].includes(app.status)) throw new AppError("CONFLICT", "Başvuru bu duruma alınamaz.");
  const s = parseSettings(app.event.settings);
  const quota = app.category === "PROGRAMMER" ? s.quotas.programmer : s.quotas.designer;
  const taken = await tx.application.count({ where: { eventId: app.eventId, category: app.category, status: "ACCEPTED" } });
  if (taken >= quota) throw new AppError("CONFLICT", "Bu kategori için kontenjan dolu.");
  await tx.application.update({ where: { id: appId }, data: { status: "ACCEPTED", isReserve: false, manualOverride: manual, decisionNote: reason } });
  const deadline = new Date(Date.now() + s.selection.invitationDays * 86400_000);
  await tx.invitation.upsert({ where: { applicationId: appId }, create: { applicationId: appId, deadline }, update: { deadline, status: "PENDING", respondedAt: null } });
  // Girişsiz başvuranın henüz şifresi yok: kabul edilince giriş için aktivasyon bağlantısı alır.
  const owner = await tx.user.findUniqueOrThrow({ where: { id: app.userId }, select: { passwordHash: true } });
  const url = owner.passwordHash
    ? `${env.APP_URL}/panel/basvurularim`
    : `${env.APP_URL}/aktivasyon?token=${encodeURIComponent(await issueToken(app.userId, "ACTIVATION", tx))}`;
  await enqueueEmail(app.email, "application.accepted", { name: app.fullName, event: app.event.name, deadline: fmtDeadline.format(deadline), url }, tx, app.eventId);
  await audit({ actorId, eventId: app.eventId, action: manual ? "application.accept_manual" : "application.accept", entity: "Application", entityId: appId, meta: reason ? { reason } : undefined }, tx);
}

const fmtDeadline = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

/** Gerekçeli manuel karar (kabul / yedek / ret). */
export async function decide(p: Principal | null, input: unknown) {
  requireAuth(p);
  const d = decisionSchema.parse(input);
  const app = await db.application.findUnique({ where: { id: d.applicationId }, select: { eventId: true, status: true, email: true, fullName: true, event: { select: { name: true } }, user: { select: { passwordHash: true } } } });
  if (!app) throw new AppError("NOT_FOUND", "Başvuru bulunamadı.");
  authorize(p, "application.review", app.eventId);
  await assertEventWritable(app.eventId);
  await db.$transaction(async (tx) => {
    if (d.decision === "ACCEPTED") return acceptInTx(tx, d.applicationId, p.id, d.reason, true);
    if (app.status === "ACCEPTED") throw new AppError("CONFLICT", "Kabul edilmiş başvuru için önce davet süreci tamamlanmalı.");
    await tx.application.update({ where: { id: d.applicationId }, data: { status: d.decision, isReserve: d.decision === "WAITLISTED", manualOverride: true, decisionNote: d.reason } });
    const url = statusUrl(d.applicationId, !!app.user.passwordHash);
    if (d.decision === "REJECTED") await enqueueEmail(app.email, "application.rejected", { name: app.fullName, event: app.event.name, url }, tx, app.eventId);
    if (d.decision === "WAITLISTED" && app.status !== "WAITLISTED") await enqueueEmail(app.email, "application.waitlisted", { name: app.fullName, event: app.event.name, url }, tx, app.eventId);
    await audit({ actorId: p.id, eventId: app.eventId, action: `application.${d.decision.toLowerCase()}`, entity: "Application", entityId: d.applicationId, meta: { reason: d.reason } }, tx);
  });
}

/** Yedeğe alır ve haber verir. Zaten yedekteyse (seçim yeniden kesinleştirildiyse) ikinci e-posta gitmez. */
async function waitlistInTx(tx: Tx, appId: string, eventName: string) {
  const r = await tx.application.updateMany({ where: { id: appId, status: { in: ["SUBMITTED", "UNDER_REVIEW"] } }, data: { status: "WAITLISTED", isReserve: true } });
  if (r.count !== 1) return;
  const app = await tx.application.findUniqueOrThrow({ where: { id: appId }, select: { email: true, fullName: true, eventId: true, user: { select: { passwordHash: true } } } });
  await enqueueEmail(app.email, "application.waitlisted", { name: app.fullName, event: eventName, url: statusUrl(appId, !!app.user.passwordHash) }, tx, app.eventId);
}

/** Sıralamaya göre kontenjan kadar asil kabul edilir, kalanlar sıralı yedek listeye alınır. */
export async function finalizeSelection(p: Principal | null, eventId: string) {
  authorize(p, "application.review", eventId);
  await assertEventWritable(eventId);
  const ranking = await computeRanking(p, eventId);
  const event = await db.event.findUniqueOrThrow({ where: { id: eventId } });
  const s = parseSettings(event.settings);
  const result = { accepted: 0, waitlisted: 0 };
  for (const cat of ["PROGRAMMER", "DESIGNER"] as const) {
    const quota = cat === "PROGRAMMER" ? s.quotas.programmer : s.quotas.designer;
    const already = await db.application.count({ where: { eventId, category: cat, status: "ACCEPTED" } });
    const list = ranking[cat];
    const free = Math.max(0, quota - already);
    for (const a of list.slice(0, free)) {
      await db.$transaction((tx) => acceptInTx(tx, a.id, p!.id, null, false));
      result.accepted++;
    }
    for (const a of list.slice(free)) {
      await db.$transaction((tx) => waitlistInTx(tx, a.id, event.name));
      result.waitlisted++;
    }
  }
  await audit({ actorId: p!.id, eventId, action: "selection.finalize", entity: "Event", entityId: eventId, meta: result });
  return result;
}

/** Kontenjan sonradan düşürülmüş olabilir: yer yoksa kimse çağrılmaz (ret/süre dolumu işlemi yine tamamlanır). */
async function inviteNextReserve(tx: Tx, eventId: string, category: Category) {
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;
  const s = parseSettings((await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { settings: true } })).settings);
  const quota = category === "PROGRAMMER" ? s.quotas.programmer : s.quotas.designer;
  if ((await tx.application.count({ where: { eventId, category, status: "ACCEPTED" } })) >= quota) return;
  const next = await tx.application.findFirst({
    where: { eventId, category, status: "WAITLISTED" },
    orderBy: [{ finalScore: { sort: "desc", nulls: "last" } }, { submittedAt: "asc" }],
    select: { id: true },
  });
  if (next) await acceptInTx(tx, next.id, null, "Boşalan kontenjan için yedekten davet", false);
}

/** Katılım onayı/reddi: yalnızca başvuru sahibi, yalnızca süre içinde. */
export async function respondInvitation(p: Principal | null, applicationId: string, accept: boolean) {
  requireAuth(p);
  await db.$transaction(async (tx) => {
    const app = await tx.application.findFirst({ where: { id: applicationId, userId: p.id }, include: { invitation: true } });
    if (!app?.invitation) throw new AppError("NOT_FOUND", "Davet bulunamadı.");
    const r = await tx.invitation.updateMany({
      where: { id: app.invitation.id, status: "PENDING", deadline: { gt: new Date() } },
      data: { status: accept ? "CONFIRMED" : "DECLINED", respondedAt: new Date() },
    });
    if (r.count !== 1) throw new AppError("CONFLICT", "Davet süresi dolmuş veya zaten yanıtlanmış.");
    if (accept) {
      const exists = await tx.roleAssignment.findFirst({ where: { userId: p.id, role: "PARTICIPANT", eventId: app.eventId } });
      if (!exists) await tx.roleAssignment.create({ data: { userId: p.id, role: "PARTICIPANT", eventId: app.eventId } });
    } else {
      await tx.application.update({ where: { id: app.id }, data: { status: "WITHDRAWN" } });
      await inviteNextReserve(tx, app.eventId, app.category);
    }
    await audit({ actorId: p.id, eventId: app.eventId, action: accept ? "invitation.confirm" : "invitation.decline", entity: "Application", entityId: app.id }, tx);
  });
}

/** Zamanlanmış iş: süresi dolan davetleri kapatır ve yedekten sıradakini davet eder. */
export async function expireInvitations(now = new Date()) {
  const expired = await db.invitation.findMany({ where: { status: "PENDING", deadline: { lt: now } }, select: { id: true, applicationId: true } });
  let count = 0;
  for (const inv of expired) {
    await db.$transaction(async (tx) => {
      const r = await tx.invitation.updateMany({ where: { id: inv.id, status: "PENDING" }, data: { status: "EXPIRED" } });
      if (r.count !== 1) return;
      const app = await tx.application.update({ where: { id: inv.applicationId }, data: { status: "WITHDRAWN" } });
      await audit({ eventId: app.eventId, action: "invitation.expire", entity: "Application", entityId: app.id }, tx);
      await inviteNextReserve(tx, app.eventId, app.category);
      count++;
    });
  }
  return count;
}

/** CSV dışa aktarma; formül enjeksiyonuna karşı hücreler kaçışlanır. */
export async function exportApplicationsCsv(p: Principal | null, eventId: string, filter?: unknown) {
  authorize(p, "application.review", eventId);
  const rows = await db.application.findMany({
    where: { eventId, ...applicationFilter(filter) },
    orderBy: [{ category: "asc" }, { finalScore: { sort: "desc", nulls: "last" } }],
    select: { fullName: true, studentNo: true, email: true, grade: true, gpa: true, category: true, status: true, isReserve: true, finalScore: true, department: { select: { name: true, faculty: { select: { name: true } } } } },
  });
  const head = ["Ad Soyad", "Öğrenci No", "E-posta", "Fakülte", "Bölüm", "Sınıf", "GNO", "Kategori", "Durum", "Yedek", "Puan"];
  return toCsv([head, ...rows.map((r) => [r.fullName, r.studentNo, r.email, r.department.faculty.name, r.department.name, r.grade, r.gpa, r.category, r.status, r.isReserve ? "Evet" : "", r.finalScore])]);
}

/** GitHub özetini yeniler; servis kesintisinde mevcut veriyi korur. */
export async function refreshGithub(p: Principal | null, applicationId: string, fetchImpl?: typeof fetch) {
  const app = await db.application.findUnique({ where: { id: applicationId }, select: { eventId: true, githubUrl: true } });
  if (!app) throw new AppError("NOT_FOUND", "Başvuru bulunamadı.");
  authorize(p, "application.review", app.eventId);
  if (!app.githubUrl) return null;
  const snap = await fetchGithubSnapshot(app.githubUrl, fetchImpl);
  if (snap) await db.application.update({ where: { id: applicationId }, data: { githubSnapshot: snap } });
  return snap;
}

/** Başvuru sayfası bağlamı. Herkese açıktır: ziyaretçi formu görür; giriş yapmışsa kendi başvurusu da gelir. */
export async function applicationFormContext(p: Principal | null, slug: string) {
  const e = await db.event.findUnique({
    where: { slug },
    select: { id: true, slug: true, name: true, status: true, settings: true, phases: { where: { type: "APPLICATION" }, select: { startsAt: true, endsAt: true } }, formFields: { orderBy: { order: "asc" }, select: { key: true, label: true, type: true, required: true, options: true } } },
  });
  if (!e || e.status !== "PUBLISHED") throw new AppError("NOT_FOUND", "Etkinlik bulunamadı.");
  const now = new Date();
  const ph = e.phases[0];
  const settings = parseSettings(e.settings);
  const [faculties, mine] = await Promise.all([
    db.faculty.findMany({ orderBy: { name: "asc" }, select: { name: true, departments: { orderBy: { name: "asc" }, select: { id: true, name: true } } } }),
    !p ? null : db.application.findFirst({
      where: { eventId: e.id, userId: p.id },
      select: { id: true, status: true, studentNo: true, fullName: true, phone: true, departmentId: true, grade: true, gpa: true, category: true, flexibleRole: true, skillLevel: true, primaryArchetype: true, secondaryArchetype: true, teamFitConsentAt: true, transcriptFileId: true, githubUrl: true, portfolioUrl: true, experience: true, technologies: true, motivation: true, extra: true },
    }),
  ]);
  const open = !!ph && now >= ph.startsAt && now <= ph.endsAt;
  return {
    event: { id: e.id, slug: e.slug, name: e.name, deadline: ph?.endsAt ?? null },
    open, guest: !p,
    allowedEmailDomains: settings.application.allowedEmailDomains,
    quotas: settings.quotas,
    teams: settings.teams,
    canEdit: open && (!mine || (mine.status === "SUBMITTED" && settings.application.allowUpdateUntilDeadline)),
    transcriptMaxMb: settings.application.transcriptMaxMb,
    faculties, formFields: e.formFields,
    mine: mine && { ...mine, gpa: Number(mine.gpa), extra: (mine.extra ?? {}) as Record<string, string> },
  };
}

/** Değerlendirme ekranı: kriterler ve değerlendiricinin kendi verdiği puan/notlar (başkalarınınki bağımsızlık için gösterilmez). */
export async function reviewContext(p: Principal | null, eventId: string, applicationIds: string[]) {
  authorize(p, "application.review", eventId);
  const [criteria, scores, notes] = await Promise.all([
    db.selectionCriterion.findMany({ where: { eventId }, orderBy: { order: "asc" }, select: { id: true, name: true, maxScore: true, weight: true } }),
    db.applicationScore.findMany({ where: { reviewerId: p.id, applicationId: { in: applicationIds } }, select: { applicationId: true, criterionId: true, score: true } }),
    db.reviewerNote.findMany({ where: { reviewerId: p.id, applicationId: { in: applicationIds } }, select: { applicationId: true, note: true } }),
  ]);
  return {
    criteria: criteria.map((c) => ({ ...c, weight: Number(c.weight) })),
    myScores: Object.fromEntries(applicationIds.map((a) => [a, Object.fromEntries(scores.filter((s) => s.applicationId === a).map((s) => [s.criterionId, Number(s.score)]))])),
    myNotes: Object.fromEntries(notes.map((n) => [n.applicationId, n.note])),
  };
}
