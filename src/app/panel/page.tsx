import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { getParticipantDashboard } from "@/modules/dashboard/dashboard.service";
import { fallbackAvatar } from "@/modules/avatar/avatar.service";
import { PixelAvatar } from "@/components/pixel-avatar";
import { PixelIcon } from "@/components/pixel-icon";
import { JamClock } from "@/components/jam-clock";
import { StaffDashboard } from "./staff-dashboard";

export const metadata = { title: "Ana sayfa" };

const PHASE_LABEL: Record<string, string> = { APPLICATION: "Başvuru", TRAINING: "Eğitim", JAM: "Game Jam", RESULTS: "Sonuçlar" };
const CAT_LABEL: Record<string, string> = { PROGRAMMER: "Yazılımcı", DESIGNER: "Tasarımcı" };
const dtDay = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "Europe/Istanbul" });
const dt = new Intl.DateTimeFormat("tr-TR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

async function Dashboard() {
  const user = await requireUserPage();
  const principal = await getPrincipal();
  const has = (...r: string[]) => !!principal?.roles.some((x) => r.includes(x.role));
  // Görevli (katılımcı/başvuru sahibi olmayan) kullanıcılar kendi rol paneline iner.
  if (!has("PARTICIPANT", "APPLICANT") && has("SYSTEM_ADMIN", "ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY")) return <StaffDashboard name={user.fullName} />;
  const d = await getParticipantDashboard(principal);
  const staff = [
    has("SYSTEM_ADMIN", "ORGANIZER") && { href: "/panel/yonetim", label: "Etkinlik yönetimi" },
    has("INSTRUCTOR", "ASSISTANT_INSTRUCTOR") && { href: "/panel/egitim", label: "Derslerim" },
    has("JURY") && { href: "/panel/juri", label: "Jüri değerlendirme" },
    has("SYSTEM_ADMIN") && { href: "/panel/kullanicilar", label: "Kullanıcılar" },
  ].filter(Boolean) as { href: string; label: string }[];
  const avatar = d.avatar ?? fallbackAvatar(user.id);
  const firstName = user.fullName.split(" ")[0];
  const p = d.progress;
  const pct = p.nextXp ? Math.round(((p.xp - p.levelXp) / (p.nextXp - p.levelXp)) * 100) : 100;
  const ev = d.event;
  const att = ev?.attendance;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 lg:px-8">
      {/* Tek sıradaki iş önde; karakter küçük ve isteğe bağlı. */}
      <section className="pixel-corners grid items-center gap-6 bg-gradient-to-br from-panel-2 to-panel p-6 sm:grid-cols-[1fr_auto] md:p-8">
        <div>
          <p className="text-muted">Selam {firstName}{ev && ` · ${ev.name}`}</p>
          <p className="eyebrow mt-4">Sıradaki işin</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight md:text-5xl">{d.mission.title}</h1>
          <p className="mt-2 max-w-xl text-muted">{d.mission.detail}</p>
          <Link href={d.mission.href} className="btn-primary mt-5">{d.mission.cta} ▸</Link>
        </div>
        <Link href="/panel/karakter" className="flex items-center gap-4 sm:w-36 sm:flex-col sm:gap-2 sm:text-center">
          <PixelAvatar config={avatar} title={d.avatar?.name ?? "Karakterin"} className="h-24 w-16 sm:h-36 sm:w-24" />
          <span className="flex-1 text-sm text-muted sm:w-full">
            {d.avatar ? <>{d.avatar.name} · Seviye {p.level}</> : "Karakterini oluştur ▸"}
            {d.avatar && <span className="xp-bar mt-1.5 block"><span className="block h-full bg-lime" style={{ width: `${pct}%` }} /></span>}
          </span>
        </Link>
      </section>

      {staff.length > 0 && (
        <nav aria-label="Görev menüsü" className="flex flex-wrap items-center gap-2">
          <span className="eyebrow mr-2">Diğer görevlerin</span>
          {staff.map((x) => <Link key={x.href} href={x.href} className="btn-ghost">{x.label} ▸</Link>)}
        </nav>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {ev?.jam && new Date(ev.jam.endsAt) > new Date() && (
          <section className="dark-island pixel-corners bg-[linear-gradient(135deg,#2a1260,#120c24)] p-6 lg:col-span-7">
            <h2 className="eyebrow">{new Date(ev.jam.startsAt) > new Date() ? "Jam başlangıcına kalan süre" : "Teslime kalan süre"}</h2>
            <div className="mt-4"><JamClock to={(new Date(ev.jam.startsAt) > new Date() ? ev.jam.startsAt : ev.jam.endsAt).toISOString()} /></div>
          </section>
        )}

        <section className={ev?.jam && new Date(ev.jam.endsAt) > new Date() ? "lg:col-span-5" : "lg:col-span-12"}>
          <h2 className="eyebrow mb-3">Yeni bildirimler</h2>
          <ul className="space-y-2">
            {d.notifications.map((n) => (
              <li key={n.id} className="pixel-corners border-l-4 border-lime bg-panel p-4"><Link href={n.link?.startsWith("/") ? n.link : "/panel/bildirimler"} className="block hover:text-lime"><span className="font-semibold">{n.title}</span><span className="line-clamp-2 block text-sm text-muted">{n.body}</span></Link></li>
            ))}
            {d.announcements.slice(0, d.notifications.length ? 1 : 3).map((a) => (
              <li key={a.id} className="pixel-corners border-l-4 border-violet bg-panel p-4"><p className="font-semibold">{a.title}</p><p className="line-clamp-2 text-sm text-muted">{a.body}</p></li>
            ))}
            {!d.notifications.length && !d.announcements.length && <li className="surface p-4 text-muted">Yeni bildirim yok.</li>}
          </ul>
        </section>

        {/* Etkinliğe katılınca açılan bölümler; katılmamış kişiye boş kutu gösterilmez. */}
        {ev && <>
        {/* Eğitim ilerlemesi */}
        <section className="surface p-6 lg:col-span-5">
          <h2 className="eyebrow">Eğitime devamın</h2>
          {att && att.total === 0 ? (
            <p className="mt-3 text-muted">Henüz başlamış bir eğitim yok. İlk oturumdan sonra devam oranın burada görünecek.</p>
          ) : att ? (
            <>
              <div className="mt-3 flex items-end gap-3">
                <span className="font-display text-6xl font-bold leading-none">{Math.round(att.rate)}<span className="text-2xl text-muted">%</span></span>
                <span className={`mb-1 text-xs font-semibold ${att.meetsRequirement ? "text-lime" : "text-danger"}`}>{att.meetsRequirement ? "Sertifika yolunda" : "Sertifika için yetersiz"}</span>
              </div>
              <div className="mt-4 flex gap-1" aria-label={`${att.attended} / ${att.total} oturum`}>
                {Array.from({ length: Math.max(att.total, 1) }, (_, i) => (
                  <span key={i} className={`h-4 flex-1 ${i < att.attended ? "bg-lime" : i < att.attended + att.excused ? "bg-lavender/50" : "bg-bg-2"}`} />
                ))}
              </div>
              <p className="mt-2 text-sm text-muted">{att.attended} katıldın · {att.late} geç · {att.excused} mazeretli · {att.absent} devamsız</p>
            </>
          ) : <p className="mt-3 text-muted">Bir etkinliğe katıldığında eğitim yolculuğun burada görünecek.</p>}
        </section>

        {/* Takvim: aşamalar ve yaklaşan eğitimler */}
        <section className="surface p-6 lg:col-span-7">
          <h2 className="eyebrow">Takvim</h2>
          <ol className="mt-4 space-y-4 border-l-2 border-dashed border-line pl-5">
            {ev?.phases.map((ph) => (
              <li key={ph.type} className={`relative ${ph.state === "done" ? "opacity-60" : ""}`}>
                <span aria-hidden className={`absolute -left-[27px] top-1 h-3 w-3 ${ph.state === "now" ? "animate-blink bg-lime" : ph.state === "done" ? "bg-violet" : "bg-bg-2 ring-1 ring-line"}`} />
                <p className="font-semibold">{PHASE_LABEL[ph.type]} {ph.state === "done" && <span className="text-xs font-semibold text-lime">✓</span>}{ph.state === "now" && <span className="text-xs font-semibold text-lime"> · ŞU AN</span>}</p>
                <p className="text-sm text-muted">{dtDay.format(ph.startsAt)} – {dtDay.format(ph.endsAt)}</p>
              </li>
            ))}
            {ev?.sessions.map((s) => (
              <li key={s.id} className="relative">
                <span aria-hidden className="absolute -left-[27px] top-1 h-3 w-3 bg-lavender" />
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-muted">{dt.format(s.startsAt)} · {s.location} · {s.plannedMinutes} dk</p>
              </li>
            ))}
            {!ev && <li className="text-muted">Bir etkinliğe katıldığında yol haritan burada belirecek.</li>}
          </ol>
        </section>

        {/* Takım: arkadaşlar tam boy karakterleriyle */}
        <section className="surface p-6 lg:col-span-12">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">Takım</p>
            {ev?.team?.game && <span className="text-xs font-semibold text-muted">{ev.team.game.finalVersionId ? "Oyun teslim edildi ✓" : `Oyun: ${ev.team.game.title}`}</span>}
          </div>
          {ev?.team ? (
            <>
              <h2 className="mt-1 font-display text-2xl font-bold">{ev.team.name}</h2>
              <ul className="mt-4 flex flex-wrap items-end gap-4">
                {ev.team.members.map((m) => (
                  <li key={m.id} className="flex flex-col items-center">
                    <PixelAvatar config={m.avatar} title={m.firstName} className={`h-32 w-20 ${m.me ? "drop-shadow-[0_0_10px_rgba(196,245,66,0.6)]" : ""}`} />
                    <span className="mt-1 text-sm">{m.firstName}{m.me && <span className="text-lime"> (sen)</span>}</span>
                    <span className="text-xs font-semibold text-muted">{CAT_LABEL[m.category]}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="mt-3 text-muted">Takımlar oluşturulduğunda ekibin burada sıraya girecek.</p>}
        </section>

        </>}
      </div>

      <details className="surface p-5">
        <summary className="cursor-pointer font-semibold">Başarımlarım</summary>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { on: p.counts.attendance > 0, label: "İlk ders" },
            { on: p.counts.teams > 0, label: "Takım oyuncusu" },
            { on: p.counts.games > 0, label: "Oyun teslim" },
            { on: d.certificates.length > 0, label: "Sertifikalı" },
            { on: p.level >= 5, label: "Seviye 5" },
            { on: p.level >= 10, label: "Seviye 10" },
          ].map((a) => (
            <li key={a.label} className={`pixel-corners flex flex-col items-center gap-1.5 p-3 text-center ${a.on ? "bg-violet/25" : "bg-bg-2 opacity-60"}`}>
              <PixelIcon name={a.on ? "star" : "lock"} size={22} className={a.on ? "text-lime" : "text-muted"} />
              <span className="text-xs">{a.label}</span>
            </li>
          ))}
        </ul>
      </details>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-10 text-muted">Yükleniyor…</p>}>
      <Dashboard />
    </Suspense>
  );
}
