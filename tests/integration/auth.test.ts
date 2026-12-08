import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { changePassword, login, register, requestPasswordReset, resetPassword, verifyEmail } from "@/modules/auth/auth.service";
import { issueToken } from "@/modules/auth/token.repo";
import { validateSession } from "@/modules/auth/session.repo";
import { cleanupUsers, makeUser, PW, uid } from "./helpers";

const ids: string[] = [];
const meta = () => ({ ip: uid(), userAgent: "vitest" });
afterAll(async () => {
  await cleanupUsers(ids);
  await db.rateLimitBucket.deleteMany({});
});

describe("kayıt ve doğrulama", () => {
  it("kayıt doğrulama e-postasını kuyruğa yazar, şifre düz saklanmaz", async () => {
    const email = `${uid()}@ogr.balikesir.edu.tr`;
    await register({ email, fullName: "Sentetik Öğrenci", password: PW }, meta());
    const u = await db.user.findUniqueOrThrow({ where: { email }, include: { roles: true } });
    ids.push(u.id);
    expect(u.passwordHash).toMatch(/^\$argon2id\$/);
    expect(u.roles.map((r) => r.role)).toEqual(["APPLICANT"]);
    expect(await db.emailOutbox.count({ where: { toEmail: email, templateKey: "auth.verify_email" } })).toBe(1);
  });
  it("doğrulanmamış e-posta ile giriş yapılamaz", async () => {
    const u = await makeUser({ verified: false });
    ids.push(u.id);
    await expect(login({ email: u.email, password: PW }, meta())).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("e-posta doğrulama token'ı tek kullanımlık", async () => {
    const u = await makeUser({ verified: false });
    ids.push(u.id);
    const t = await issueToken(u.id, "EMAIL_VERIFY");
    await verifyEmail({ token: t });
    await expect(verifyEmail({ token: t })).rejects.toMatchObject({ code: "VALIDATION" });
  });
});

describe("giriş", () => {
  it("doğru bilgilerle oturum açılır ve token yalnızca hash olarak saklanır", async () => {
    const u = await makeUser();
    ids.push(u.id);
    const { token } = await login({ email: u.email, password: PW }, meta());
    expect(await db.session.count({ where: { tokenHash: sha256(token) } })).toBe(1);
    expect(await db.session.count({ where: { tokenHash: token } })).toBe(0);
    expect((await validateSession(token))?.user.id).toBe(u.id);
  });
  it("yanlış şifre ile var olmayan kullanıcı aynı hatayı verir", async () => {
    const u = await makeUser();
    ids.push(u.id);
    const a = await login({ email: u.email, password: "yanlis12345" }, meta()).catch((e) => e.message);
    const b = await login({ email: `${uid()}@x.com`, password: "yanlis12345" }, meta()).catch((e) => e.message);
    expect(a).toBe(b);
  });
  it("5 hatalı denemeden sonra hesap kilitlenir", async () => {
    const u = await makeUser();
    ids.push(u.id);
    for (let i = 0; i < 5; i++) await login({ email: u.email, password: "yanlis12345" }, meta()).catch(() => {});
    await expect(login({ email: u.email, password: PW }, meta())).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });
  it("pasif kullanıcının oturumu geçersizdir", async () => {
    const u = await makeUser();
    ids.push(u.id);
    const { token } = await login({ email: u.email, password: PW }, meta());
    await db.user.update({ where: { id: u.id }, data: { isActive: false } });
    expect(await validateSession(token)).toBeNull();
  });
});

describe("şifre sıfırlama ve geçici kimlik (kabul testi 05)", () => {
  it("var olmayan e-posta için de aynı yanıt döner", async () => {
    await expect(requestPasswordReset({ email: `${uid()}@x.com` }, meta())).resolves.toEqual({ ok: true });
  });
  it("sıfırlama bağlantısı ikinci kez kullanılamaz ve eski oturumlar iptal edilir", async () => {
    const u = await makeUser();
    ids.push(u.id);
    const { token: session } = await login({ email: u.email, password: PW }, meta());
    const t = await issueToken(u.id, "PASSWORD_RESET");
    await resetPassword({ token: t, password: "YeniSifre4567" }, meta());
    expect(await validateSession(session)).toBeNull();
    await expect(resetPassword({ token: t, password: "BaskaSifre890" }, meta())).rejects.toMatchObject({ code: "VALIDATION" });
  });
  it("eş zamanlı iki aktivasyon isteğinden yalnızca biri başarılı olur", async () => {
    const u = await makeUser();
    ids.push(u.id);
    const t = await issueToken(u.id, "ACTIVATION");
    const r = await Promise.allSettled([
      resetPassword({ token: t, password: "AktifSifre111" }, meta(), "ACTIVATION"),
      resetPassword({ token: t, password: "AktifSifre222" }, meta(), "ACTIVATION"),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });
  it("süresi dolmuş token reddedilir", async () => {
    const u = await makeUser();
    ids.push(u.id);
    const t = await issueToken(u.id, "PASSWORD_RESET");
    await db.oneTimeToken.updateMany({ where: { userId: u.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(resetPassword({ token: t, password: "YeniSifre4567" }, meta())).rejects.toMatchObject({ code: "VALIDATION" });
  });
  it("şifre değişince zorunlu değişim bayrağı kalkar", async () => {
    const u = await makeUser();
    ids.push(u.id);
    await db.user.update({ where: { id: u.id }, data: { mustChangePassword: true } });
    await changePassword(u.id, { currentPassword: PW, newPassword: "YeniSifre4567" }, meta());
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).mustChangePassword).toBe(false);
  });
});
