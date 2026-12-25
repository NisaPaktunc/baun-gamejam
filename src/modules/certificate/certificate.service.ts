import { randomBytes } from "node:crypto";
import { z } from "zod";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";
import type { CertificateType } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { fitSize, loadFonts, wrapText } from "@/lib/pdf";
import { audit } from "@/lib/audit";
import { authorize, can, requireAuth, type Principal } from "@/lib/authz";
import { assertEventWritable, parseSettings } from "@/modules/event/event.service";
import { attendanceSummary } from "@/modules/training/attendance.service";

/** Tahmin edilemez, okunabilir seri no (karışan karakterler yok). */
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newSerial = () => Array.from(randomBytes(12), (b) => ALPHA[b % ALPHA.length]).join("").replace(/(.{4})/g, "$1-").slice(0, 14);

type Issue = { userId: string; type: CertificateType; detail: string };

/**
 * Koşula göre otomatik belge tanımlama:
 * katılımcı → devam eşiği (+ ayara göre takım teslimi), eğitmen/yardımcı → onaylı eğitim, jüri → gönderilmiş değerlendirme, ödül → kazanan takım üyeleri.
 * Var olan belge tekrar üretilmez.
 */
export async function issueCertificates(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  const settings = parseSettings((await db.event.findUniqueOrThrow({ where: { id: eventId } })).settings);
  const toIssue: Issue[] = [];

  for (const { userId } of await db.roleAssignment.findMany({ where: { eventId, role: "PARTICIPANT" }, select: { userId: true } })) {
    const s = await attendanceSummary(p, eventId, userId);
    if (s.rate < settings.certificates.participantMinAttendancePercent) continue;
    if (settings.certificates.requireSubmission) {
      const m = await db.teamMember.findUnique({ where: { eventId_userId: { eventId, userId } }, select: { team: { select: { game: { select: { finalVersionId: true } } } } } });
      if (!m?.team.game?.finalVersionId) continue;
    }
    toIssue.push({ userId, type: "PARTICIPANT", detail: "" });
  }
  for (const s of await db.trainingStaff.findMany({ where: { session: { eventId, approvedAt: { not: null } } }, select: { userId: true, role: true }, distinct: ["userId", "role"] }))
    toIssue.push({ userId: s.userId, type: s.role === "INSTRUCTOR" ? "INSTRUCTOR" : "ASSISTANT_INSTRUCTOR", detail: "" });
  for (const e of await db.juryEvaluation.findMany({ where: { game: { eventId }, status: "SUBMITTED" }, select: { juryId: true }, distinct: ["juryId"] }))
    toIssue.push({ userId: e.juryId, type: "JURY", detail: "" });
  for (const a of await db.award.findMany({ where: { category: { eventId } }, include: { category: true, game: { select: { team: { select: { members: { select: { userId: true } } } } } } } }))
    for (const m of a.game.team.members) toIssue.push({ userId: m.userId, type: "AWARD", detail: `${a.category.name} — ${a.rank}.` });

  let created = 0;
  await db.$transaction(async (tx) => {
    for (const i of toIssue) {
      const exists = await tx.certificate.findFirst({ where: { eventId, userId: i.userId, type: i.type, detail: i.detail } });
      if (exists) continue;
      await tx.certificate.create({ data: { eventId, ...i, serial: newSerial() } });
      created++;
    }
    await audit({ actorId: p.id, eventId, action: "certificate.issue", entity: "Event", entityId: eventId, meta: { created } }, tx);
  });
  return { created };
}

/** Herkese açık doğrulama: yalnızca belge geçerliliği, ad ve etkinlik (başka kişisel veri yok). İptal edilen belge geçersizdir (kabul testi 22). */
export async function verifyCertificate(serial: string) {
  const c = await db.certificate.findUnique({
    where: { serial: serial.trim().toUpperCase() },
    select: { serial: true, type: true, detail: true, issuedAt: true, revokedAt: true, user: { select: { fullName: true } }, event: { select: { name: true, year: true } } },
  });
  if (!c) return { valid: false as const, reason: "NOT_FOUND" as const };
  if (c.revokedAt) return { valid: false as const, reason: "REVOKED" as const, revokedAt: c.revokedAt };
  return { valid: true as const, serial: c.serial, type: c.type, detail: c.detail, issuedAt: c.issuedAt, name: c.user.fullName, event: `${c.event.name} (${c.event.year})` };
}

export async function revokeCertificate(p: Principal | null, certificateId: string, reason: string) {
  const c = await db.certificate.findUnique({ where: { id: certificateId } });
  if (!c) throw new AppError("NOT_FOUND", "Belge bulunamadı.");
  authorize(p, "event.manage", c.eventId);
  if (c.revokedAt) throw new AppError("CONFLICT", "Belge zaten iptal edilmiş.");
  await db.$transaction(async (tx) => {
    await tx.certificate.update({ where: { id: c.id }, data: { revokedAt: new Date(), revokeReason: reason } });
    await audit({ actorId: p.id, eventId: c.eventId, action: "certificate.revoke", entity: "Certificate", entityId: c.id, meta: { reason } }, tx);
  });
}

export async function myCertificates(p: Principal | null) {
  requireAuth(p);
  return db.certificate.findMany({ where: { userId: p.id }, orderBy: { issuedAt: "desc" }, include: { event: { select: { name: true, year: true } } } });
}

const DEFAULT_BODY = "{{event}} etkinliğine katkılarından dolayı bu belgeyi almaya hak kazanmıştır.";
const TYPE_TR: Record<CertificateType, string> = { PARTICIPANT: "Katılım Belgesi", INSTRUCTOR: "Eğitmen Teşekkür Belgesi", ASSISTANT_INSTRUCTOR: "Yardımcı Eğitmen Teşekkür Belgesi", JURY: "Jüri Teşekkür Belgesi", AWARD: "Başarı Belgesi" };

/** Belge PDF'i: etkinlik şablonu (varsa) + doğrulama QR kodu. Sahibi veya organizatör indirebilir; iptal edilmiş belge üretilmez. */
export async function certificatePdf(p: Principal | null, certificateId: string) {
  requireAuth(p);
  const c = await db.certificate.findUnique({ where: { id: certificateId }, include: { user: { select: { fullName: true } }, event: { select: { id: true, name: true, year: true } } } });
  if (!c || (c.userId !== p.id && !can(p, "event.manage", c.eventId))) throw new AppError("NOT_FOUND", "Belge bulunamadı.");
  if (c.revokedAt) throw new AppError("CONFLICT", "İptal edilmiş belge indirilemez.");
  const tpl = await db.certificateTemplate.findUnique({ where: { eventId_type: { eventId: c.eventId, type: c.type } } });
  const theme = await db.eventTheme.findFirst({ where: { eventId: c.eventId, isActive: true }, select: { primaryColor: true } });
  return renderPdf({
    title: tpl?.title ?? TYPE_TR[c.type],
    name: c.user.fullName,
    body: (tpl?.body ?? DEFAULT_BODY).replace(/\{\{event\}\}/g, `${c.event.name} (${c.event.year})`) + (c.detail ? `\n${c.detail}` : ""),
    serial: c.serial,
    color: theme?.primaryColor ?? "#4f46e5",
    verifyUrl: `${env.APP_URL}/belge-dogrula/${c.serial}`,
  });
}

export async function renderPdf(d: { title: string; name: string; body: string; serial: string; color: string; verifyUrl: string }) {
  const [regular, bold] = await loadFonts();
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [f, fb] = await Promise.all([doc.embedFont(regular, { subset: true }), doc.embedFont(bold, { subset: true })]);
  const page = doc.addPage([842, 595]);
  const hex = d.color.replace("#", "");
  const color = rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
  page.drawRectangle({ x: 20, y: 20, width: 802, height: 555, borderColor: color, borderWidth: 6 });
  const center = (text: string, y: number, size: number, font = f) => page.drawText(text, { x: (842 - font.widthOfTextAtSize(text, size)) / 2, y, size, font, color: rgb(0.1, 0.1, 0.15) });
  center("Balıkesir Üniversitesi · Oyun Geliştirme Kampı ve Game Jam", 520, 14);
  center(d.title, 450, fitSize(d.title, fb, 34, 720), fb);
  center(d.name, 370, fitSize(d.name, fb, 28, 720), fb);
  wrapText(d.body, f, 14, 640).slice(0, 8).forEach((line, i) => center(line, 320 - i * 22, 14));
  const qr = await doc.embedPng(await QRCode.toBuffer(d.verifyUrl, { margin: 1, width: 240 }));
  page.drawImage(qr, { x: 700, y: 45, width: 100, height: 100 });
  page.drawText(`Belge No: ${d.serial}`, { x: 50, y: 60, size: 11, font: f });
  page.drawText(`Doğrulama: ${d.verifyUrl}`, { x: 50, y: 42, size: 9, font: f });
  doc.setTitle(`${d.title} - ${d.name}`);
  return Buffer.from(await doc.save());
}


/** Organizatör belge listesi: kişi adı, tür, seri ve iptal durumu. */
export async function eventCertificates(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  return db.certificate.findMany({
    where: { eventId }, orderBy: [{ type: "asc" }, { issuedAt: "desc" }],
    select: { id: true, type: true, serial: true, detail: true, issuedAt: true, revokedAt: true, revokeReason: true, user: { select: { fullName: true } } },
  });
}

/** Etkinliğin belge metinleri; özelleştirilmemişse varsayılan döner. */
export async function certificateTemplates(p: Principal | null, eventId: string) {
  authorize(p, "event.manage", eventId);
  const rows = await db.certificateTemplate.findMany({ where: { eventId } });
  return (Object.keys(TYPE_TR) as CertificateType[]).map((type) => {
    const own = rows.find((r) => r.type === type);
    return { type, label: TYPE_TR[type], title: own?.title ?? TYPE_TR[type], body: own?.body ?? DEFAULT_BODY };
  });
}

const templateSchema = z.object({
  eventId: z.string().cuid(),
  type: z.enum(["PARTICIPANT", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY", "AWARD"]),
  title: z.string().trim().min(3).max(80),
  body: z.string().trim().min(10).max(500),
});

/** Metin, indirilen tüm PDF'lere uygulanır; seri no ve doğrulama kaydı değişmez. */
export async function saveCertificateTemplate(p: Principal | null, input: unknown) {
  const { eventId, type, ...d } = templateSchema.parse(input);
  authorize(p, "event.manage", eventId);
  await assertEventWritable(eventId);
  await db.$transaction(async (tx) => {
    await tx.certificateTemplate.upsert({ where: { eventId_type: { eventId, type } }, create: { eventId, type, ...d }, update: d });
    await audit({ actorId: p.id, eventId, action: "certificate.template", entity: "CertificateTemplate", entityId: type }, tx);
  });
}
