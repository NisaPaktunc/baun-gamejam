/** Varsayılan şablonlar; EmailTemplate tablosundaki etkinliğe/global kayıt bunları geçersiz kılar (panelden yönetilir). */
export const DEFAULT_TEMPLATES: Record<string, { subject: string; body: string }> = {
  "auth.verify_email": { subject: "E-posta adresinizi doğrulayın", body: "Merhaba {{name}},\n\nHesabınızı doğrulamak için: {{url}}\n\nBağlantı 24 saat geçerlidir." },
  "auth.password_reset": { subject: "Şifre sıfırlama", body: "Merhaba {{name}},\n\nŞifrenizi sıfırlamak için: {{url}}\n\nBağlantı 30 dakika geçerlidir. Bu isteği siz yapmadıysanız dikkate almayın." },
  "auth.activation": { subject: "Hesabınızı etkinleştirin", body: "Merhaba {{name}},\n\nHesabınızı etkinleştirip şifrenizi belirlemek için: {{url}}" },
  "staff.invited": { subject: "{{event}} ekibine davet edildiniz", body: "Merhaba {{name}},\n\n{{event}} etkinliğine {{role}} olarak eklendiniz. Başlamak için (ilk kez giriyorsanız şifrenizi belirleyerek): {{url}}" },
  reminder: { subject: "Hatırlatma: {{title}}", body: "Merhaba {{name}},\n\n{{body}}\n\n{{url}}" },
  announcement: { subject: "{{title}}", body: "Merhaba {{name}},\n\n{{body}}" },
  "application.received": { subject: "{{event}} başvurunuz alındı", body: "Merhaba {{name}},\n\n{{event}} için başvurunuz alındı. Başvurunuzun durumunu görmek ve son tarihe kadar düzenlemek için: {{url}}\n\nBu bağlantı size özeldir, paylaşmayın." },
  "application.accepted": { subject: "{{event}} başvurunuz kabul edildi", body: "Tebrikler {{name}}!\n\n{{event}} için kabul edildiniz. Aşağıdaki bağlantıdan giriş yapıp (ilk kez giriyorsanız şifrenizi belirleyip) katılımınızı {{deadline}} tarihine kadar onaylayın: {{url}}" },
  "application.waitlisted": { subject: "{{event}} için yedek listedesiniz", body: "Merhaba {{name}},\n\n{{event}} için yedek listeye alındınız. Yer açılırsa sizi sırayla e-postayla davet edeceğiz. Durumunuzu görmek için: {{url}}" },
  "application.rejected": { subject: "Başvuru sonucu", body: "Merhaba {{name}},\n\n{{event}} için başvurunuzu kabul edemedik. Sonraki etkinliklerde başvurunuza öncelik tanınacaktır." },
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Organizatörün düzenleyebildiği şablonlar ve her birinde kullanılabilen alanlar. */
export const TEMPLATE_FIELDS: Record<string, string[]> = {
  "application.received": ["name", "event", "url"],
  "application.accepted": ["name", "event", "deadline", "url"],
  "application.waitlisted": ["name", "event", "url"],
  "application.rejected": ["name", "event", "url"],
  reminder: ["name", "title", "body", "url"],
  announcement: ["name", "title", "body"],
  "staff.invited": ["name", "event", "role", "url"],
};

/** {{alan}} yer tutucularını doldurur; HTML çıktısında değerler kaçışlanır. */
export function render(tpl: { subject: string; body: string }, data: Record<string, unknown>) {
  const fill = (s: string, escape: boolean) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => { const v = String(data[k] ?? ""); return escape ? esc(v) : v; });
  const text = fill(tpl.body, false);
  return { subject: fill(tpl.subject, false).replace(/[\r\n]/g, " "), text, html: `<div style="font-family:sans-serif;white-space:pre-line">${fill(esc(tpl.body), true)}</div>` };
}
