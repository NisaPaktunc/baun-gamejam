import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { sha256 } from "@/lib/crypto";
import { dummyVerify, hashPassword, verifyPassword } from "@/lib/password";
import { enqueueEmail } from "@/modules/notify/outbox";
import { AUTH } from "./auth.config";
import {
  changePasswordSchema, loginSchema, registerSchema, requestResetSchema, resetPasswordSchema, tokenSchema,
} from "./auth.schema";
import { createSession, revokeAllSessions } from "./session.repo";
import { consumeToken, issueToken } from "./token.repo";

export interface RequestMeta { ip?: string | null; userAgent?: string | null }

const link = (path: string, token: string) => `${env.APP_URL}${path}?token=${encodeURIComponent(token)}`;

/** Başvuru sahibi hesabı oluşturur, doğrulama e-postası kuyruğa yazar. E-posta zaten kayıtlıysa bilgi sızdırmaz. */
export async function register(input: unknown, meta: RequestMeta) {
  const data = registerSchema.parse(input);
  await rateLimit(`register:${meta.ip ?? "?"}`, 10, 3600);
  const existing = await db.user.findUnique({ where: { email: data.email }, select: { id: true } });
  if (existing) return { ok: true as const };
  const passwordHash = await hashPassword(data.password);
  await db.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { email: data.email, fullName: data.fullName, passwordHash, roles: { create: { role: "APPLICANT" } } } });
    const token = await issueToken(user.id, "EMAIL_VERIFY", tx);
    await enqueueEmail(user.email, "auth.verify_email", { name: user.fullName, url: link("/e-posta-dogrula", token) }, tx);
    await audit({ actorId: user.id, action: "user.register", entity: "User", entityId: user.id, ip: meta.ip }, tx);
  });
  return { ok: true as const };
}

export async function verifyEmail(input: unknown) {
  const { token } = tokenSchema.parse(input);
  await db.$transaction(async (tx) => {
    const t = await consumeToken(token, "EMAIL_VERIFY", tx);
    if (!t) throw new AppError("VALIDATION", "Bağlantı geçersiz veya süresi dolmuş.");
    await tx.user.update({ where: { id: t.userId }, data: { emailVerifiedAt: new Date() } });
  });
}

const GENERIC_LOGIN_ERROR = "E-posta veya şifre hatalı.";

export async function login(input: unknown, meta: RequestMeta) {
  const { email, password } = loginSchema.parse(input);
  await rateLimit(`login:ip:${meta.ip ?? "?"}`, AUTH.loginRate.limit * 3, AUTH.loginRate.windowSec);
  await rateLimit(`login:email:${sha256(email)}`, AUTH.loginRate.limit, AUTH.loginRate.windowSec);

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash) {
    await dummyVerify(password);
    throw new AppError("UNAUTHORIZED", GENERIC_LOGIN_ERROR);
  }
  if (user.lockedUntil && user.lockedUntil > new Date())
    throw new AppError("RATE_LIMITED", "Hesap geçici olarak kilitlendi. Lütfen daha sonra deneyin.");

  if (!(await verifyPassword(user.passwordHash, password))) {
    const failed = user.failedLoginCount + 1;
    const lock = failed >= AUTH.maxFailedLogins;
    await db.user.update({
      where: { id: user.id },
      data: { failedLoginCount: lock ? 0 : failed, lockedUntil: lock ? new Date(Date.now() + AUTH.lockMs) : undefined },
    });
    await audit({ actorId: user.id, action: lock ? "auth.locked" : "auth.login_failed", entity: "User", entityId: user.id, ip: meta.ip });
    throw new AppError("UNAUTHORIZED", GENERIC_LOGIN_ERROR);
  }
  if (!user.isActive) throw new AppError("FORBIDDEN", "Hesabınız pasif durumda.");
  if (!user.emailVerifiedAt) throw new AppError("FORBIDDEN", "Lütfen önce e-posta adresinizi doğrulayın.");

  return db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
    // Sınır yalnızca başarısız denemeleri hedefler: doğru şifre hesabın sayacını sıfırlar (IP sayacı kalır).
    await tx.rateLimitBucket.deleteMany({ where: { key: `login:email:${sha256(email)}` } });
    const token = await createSession(user.id, meta, tx);
    await audit({ actorId: user.id, action: "auth.login", entity: "User", entityId: user.id, ip: meta.ip }, tx);
    return { token, mustChangePassword: user.mustChangePassword };
  });
}

/** Her zaman aynı yanıtı döner (kullanıcı varlığı sızdırılmaz). */
export async function requestPasswordReset(input: unknown, meta: RequestMeta) {
  const { email } = requestResetSchema.parse(input);
  await rateLimit(`reset:${sha256(email)}`, AUTH.resetRate.limit, AUTH.resetRate.windowSec);
  const user = await db.user.findUnique({ where: { email }, select: { id: true, email: true, fullName: true, isActive: true, passwordHash: true } });
  // Şifresiz (girişsiz başvurmuş) kişi yalnızca kabul edildiyse şifre belirleyebilir: giriş seçilenlere açıktır.
  const mayLogin = !!user?.passwordHash || (!!user && (await db.application.count({ where: { userId: user.id, status: "ACCEPTED" } })) > 0);
  if (user?.isActive && mayLogin) {
    await db.$transaction(async (tx) => {
      const token = await issueToken(user.id, "PASSWORD_RESET", tx);
      await enqueueEmail(user.email, "auth.password_reset", { name: user.fullName, url: link("/sifre-sifirla", token) }, tx);
      await audit({ actorId: user.id, action: "auth.reset_requested", entity: "User", entityId: user.id, ip: meta.ip }, tx);
    });
  }
  return { ok: true as const };
}

/** Şifre sıfırlama ve aktivasyon/geçici şifre bağlantısı: token tek kullanımlık, tüm oturumlar iptal edilir. */
export async function resetPassword(input: unknown, meta: RequestMeta, type: "PASSWORD_RESET" | "ACTIVATION" = "PASSWORD_RESET") {
  const { token, password } = resetPasswordSchema.parse(input);
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    const t = await consumeToken(token, type, tx);
    if (!t) throw new AppError("VALIDATION", "Bağlantı geçersiz veya süresi dolmuş.");
    await tx.user.update({
      where: { id: t.userId },
      data: { passwordHash, mustChangePassword: false, failedLoginCount: 0, lockedUntil: null, emailVerifiedAt: new Date() },
    });
    await revokeAllSessions(t.userId, tx);
    await audit({ actorId: t.userId, action: type === "ACTIVATION" ? "auth.activated" : "auth.password_reset", entity: "User", entityId: t.userId, ip: meta.ip }, tx);
  });
}

export async function changePassword(userId: string, input: unknown, meta: RequestMeta) {
  const { currentPassword, newPassword } = changePasswordSchema.parse(input);
  await rateLimit(`pwchange:${userId}`, AUTH.loginRate.limit, AUTH.loginRate.windowSec);
  if (currentPassword === newPassword) throw new AppError("VALIDATION", "Yeni şifre eskisiyle aynı olamaz.");
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user?.passwordHash || !(await verifyPassword(user.passwordHash, currentPassword)))
    throw new AppError("UNAUTHORIZED", "Mevcut şifre hatalı.");
  const passwordHash = await hashPassword(newPassword);
  return db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: false } });
    await revokeAllSessions(userId, tx);
    await audit({ actorId: userId, action: "auth.password_changed", entity: "User", entityId: userId, ip: meta.ip }, tx);
    return { token: await createSession(userId, meta, tx) };
  });
}
