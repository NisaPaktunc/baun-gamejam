import nodemailer from "nodemailer";

export interface Mailer { send(m: { to: string; subject: string; text: string; html: string }): Promise<void> }

export const mailConfigured = () => !!process.env.SMTP_URL;

/** SMTP_URL yoksa: geliştirmede konsola özet düşülür (alıcı adresi loglanmaz), üretimde null döner ve kuyruk bekler. */
export function createMailer(): Mailer | null {
  const url = process.env.SMTP_URL;
  if (!url && process.env.NODE_ENV === "production") return null;
  if (!url) return { send: async (m) => void console.info(`[mail:dev] ${m.subject}`) };
  const t = nodemailer.createTransport(url);
  const from = process.env.MAIL_FROM ?? "BAÜN Game Jam <no-reply@localhost>";
  return { send: async (m) => void (await t.sendMail({ from, ...m })) };
}
