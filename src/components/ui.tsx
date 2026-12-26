import Link from "next/link";
import type React from "react";
import type { ReactNode } from "react";
import { ThemeToggle } from "./theme-toggle";

/** Panel sayfalarının ortak iskeleti: piksel eyebrow + büyük başlık + sağda eylemler. */
export function PageShell({ eyebrow, title, actions, children, wide }: { eyebrow?: string; title: string; actions?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <main className={`relative z-10 mx-auto w-full ${wide ? "max-w-7xl" : "max-w-5xl"} space-y-6 px-4 py-8 lg:px-8`}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight md:text-5xl">{title}</h1>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </main>
  );
}

export function Panel({ title, children, className = "", actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={`surface min-w-0 p-5 md:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="eyebrow">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const TONES = { lime: "bg-lime/15 text-lime", violet: "bg-violet/25 text-lavender", danger: "bg-danger/15 text-danger", muted: "bg-bg-2 text-muted" } as const;
export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: keyof typeof TONES }) {
  return <span className={`pixel-corners inline-block px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>;
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="pixel-corners flex flex-col items-center gap-3 border border-dashed border-line bg-bg-2/50 p-8 text-center text-muted">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** Uzun sayfaları bölen bağlantı sekmeleri; bölüm adreste durur, geri tuşu ve paylaşım çalışır. */
export function Tabs({ label, items, active }: { label: string; items: { id: string; label: string; href: string }[]; active: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((t) => (
        <Link key={t.id} href={t.href} aria-current={t.id === active ? "page" : undefined}
          className={`pixel-corners px-4 py-2 text-sm font-semibold ${t.id === active ? "bg-violet text-white" : "bg-panel text-muted hover:bg-panel-2 hover:text-ink"}`}>{t.label}</Link>
      ))}
    </nav>
  );
}

/** Yatay çubuk dağılımı: çubuklar aynı ölçekte, sayı ve yüzde yazıyla da verilir. */
export function Bars({ data, empty = "Henüz veri yok." }: { data: [string, number][]; empty?: string }) {
  const total = data.reduce((n, [, v]) => n + v, 0);
  if (!total) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {data.map(([k, n]) => (
        <li key={k}>
          <div className="flex justify-between gap-3 text-sm"><span>{k}</span><span className="shrink-0 text-muted">{n} · %{Math.round((n / total) * 100)}</span></div>
          <div className="mt-1 h-2 bg-bg-2"><div className="h-full bg-violet" style={{ width: `${(n / total) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Basit, erişilebilir tablo: başlıklar + satırlar. Mobilde yatay kayar. */
export function Table({ head, rows, empty = "Kayıt yok." }: { head: ReactNode[]; rows: ReactNode[][]; empty?: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead><tr className="border-b border-line">{head.map((h, i) => <th key={i} scope="col" className="px-3 py-2 text-xs font-semibold text-muted">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line/60 last:border-0 hover:bg-panel-2/50">{r.map((c, j) => <td key={j} className="px-3 py-2.5 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="relative z-20 mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 lg:px-8">
      <Link href="/" className="mr-auto font-pixel text-lg text-lime sm:mr-4">BAÜN JAM</Link>
      <nav aria-label="Site menüsü" className="order-last flex w-full gap-6 text-sm sm:order-none sm:mr-auto sm:w-auto">
        <Link href="/etkinlikler" className="py-2 hover:text-lime">Etkinlikler</Link>
        <Link href="/oyunlar" className="py-2 hover:text-lime">Oyunlar</Link>
        <Link href="/galeri" className="py-2 hover:text-lime">Galeri</Link>
      </nav>
      <ThemeToggle />
      <Link href="/panel" className="btn-ghost">Hesabım</Link>
    </header>
  );
}

export const STATUS_TR: Record<string, { label: string; tone: keyof typeof TONES }> = {
  CONFIRMED: { label: "Onaylandı", tone: "lime" },
  SUBMITTED: { label: "Gönderildi", tone: "violet" }, UNDER_REVIEW: { label: "İnceleniyor", tone: "violet" },
  ACCEPTED: { label: "Kabul", tone: "lime" }, WAITLISTED: { label: "Yedek", tone: "muted" },
  REJECTED: { label: "Ret", tone: "danger" }, WITHDRAWN: { label: "Geri çekildi", tone: "muted" },
  PENDING: { label: "Yanıt bekliyor", tone: "violet" }, DECLINED: { label: "Reddedildi", tone: "danger" }, EXPIRED: { label: "Süresi doldu", tone: "muted" },
};

export const fmtDate = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
export const fmtDay = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });

/** Form girdisi sınıfı (sunucu ve istemci bileşenlerinde kullanılabilir). */
export const inputCls = "pixel-corners w-full bg-bg-2 px-3 py-2.5 text-ink outline-none placeholder:text-muted/60 focus-visible:ring-2 focus-visible:ring-lime file:mr-3 file:border-0 file:bg-violet file:px-3 file:py-1 file:text-ink";

/** datetime-local alanı için Türkiye saatinde "YYYY-MM-DDTHH:mm". */
export function toTrInput(d: Date | null | undefined) {
  if (!d) return "";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="surface p-4">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

export const ROLE_TR: Record<string, string> = {
  SYSTEM_ADMIN: "Sistem yöneticisi", ORGANIZER: "Organizatör", INSTRUCTOR: "Eğitmen", ASSISTANT_INSTRUCTOR: "Yardımcı eğitmen",
  JURY: "Jüri", PARTICIPANT: "Katılımcı", APPLICANT: "Başvuru sahibi",
};
