import nodemailer from "nodemailer";

export interface Mailer { send(m: { to: string; subject: string; text: string; html: string }): Promise<void> }

/** SMTP_URL yoksa (geliştirme/test) e-posta gönderilmez, yalnızca konsola özet düşülür (alıcı adresi loglanmaz). */
export function createMailer(): Mailer {
  const url = process.env.SMTP_URL;
  if (!url) return { send: async (m) => void console.info(`[mail:dev] ${m.subject}`) };
  const t = nodemailer.createTransport(url);
  const from = process.env.MAIL_FROM ?? "BAÜN Game Jam <no-reply@localhost>";
  return { send: async (m) => void (await t.sendMail({ from, ...m })) };
}
