import { Suspense } from "react";
import Link from "next/link";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { getParticipantDashboard } from "@/modules/dashboard/dashboard.service";
import { fallbackAvatar } from "@/modules/avatar/avatar.service";
import { PixelAvatar } from "@/components/pixel-avatar";
import { PixelIcon } from "@/components/pixel-icon";
import { JamClock } from "@/components/jam-clock";
import { StaffDashboard } from "./staff-dashboard";

export const metadata = { title: "Üs" };

const PHASE_LABEL: Record<string, string> = { APPLICATION: "Başvuru", TRAINING: "Eğitim", JAM: "Game Jam", RESULTS: "Sonuçlar" };
const CERT_LABEL: Record<string, string> = { PARTICIPANT: "Katılım", AWARD: "Ödül", INSTRUCTOR: "Eğitmen", JURY: "Jüri", ASSISTANT_INSTRUCTOR: "Yardımcı" };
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
    has("INSTRUCTOR", "ASSISTANT_INSTRUCTOR") && { href: "/panel/egitim", label: "Eğitimlerim" },
    has("JURY") && { href: "/panel/juri", label: "Jüri değerlendirme" },
    has("SYSTEM_ADMIN") && { href: "/panel/kullanicilar", label: "Kullanıcılar" },
  ].filter(Boolean) as { href: string; label: string }[];
  const avatar = d.avatar ?? fallbackAvatar(user.id);
  const heroName = d.avatar?.name ?? user.fullName.split(" ")[0];
  const p = d.progress;
  const pct = p.nextXp ? Math.round(((p.xp - p.levelXp) / (p.nextXp - p.levelXp)) * 100) : 100;
  const ev = d.event;
  const att = ev?.attendance;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 lg:px-8">
      {/* HERO: karakter arayüzün parçası, dekor değil */}
      <section className="relative overflow-hidden pixel-corners bg-gradient-to-br from-panel-2 via-panel to-bg-2">
        <div aria-hidden className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-violet/30 blur-3xl" />
        <div aria-hidden className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "linear-gradient(var(--lavender) 1px, transparent 1px), linear-gradient(90deg, var(--lavender) 1px, transparent 1px)", backgroundSize: "32px 32px" }} />
        <div className="relative grid items-end gap-6 p-6 md:grid-cols-[1.25fr_1fr] md:p-10">
          <div className="space-y-6 pb-2">
            <p className="eyebrow">Selam, {heroName} · {ev ? ev.name : "Henüz bir etkinlikte değilsin"}</p>
            <h1 className="font-display text-5xl font-bold uppercase leading-[0.9] tracking-tight md:text-7xl">
              Sıradaki <span className="text-lime">seviyen</span><br />burada başlıyor.
            </h1>
            <div className="max-w-md surface p-4">
              <p className="eyebrow text-lavender">Aktif görev</p>
              <p className="mt-1 text-xl font-semibold">{d.mission.title}</p>
              <p className="text-sm text-muted">{d.mission.detail}</p>
            </div>
            <Link href={d.mission.href} className="btn-primary glow-lime">Maceraya devam et ▸</Link>
          </div>

          <div className="relative mx-auto flex h-[420px] w-full max-w-sm items-end justify-center">
            <div aria-hidden className="absolute bottom-4 h-8 w-60 rounded-[50%] border-2 border-lime/40 bg-lime/10" />
            <Link href="/panel/karakter" aria-label="Karakterini düzenle" className="relative">
              <PixelAvatar config={avatar} title={`${heroName} karakteri`} className="h-[380px] w-[254px] animate-float drop-shadow-[0_16px_30px_rgba(124,58,237,0.55)]" />
            </Link>
            {/* Karakterin etrafında süzülen oyun HUD öğeleri */}
            <div className="absolute left-0 top-0 surface px-3 py-2">
              <p className="font-pixel text-2xl leading-none text-lime">SV {p.level}</p>
              <p className="font-pixel text-[0.65rem] uppercase text-muted">{p.title}</p>
            </div>
            <div className="absolute right-0 top-0 w-40 surface p-3">
              <p className="font-pixel text-[0.65rem] text-muted">XP {p.xp}{p.nextXp ? ` / ${p.nextXp}` : ""}</p>
              <div className="xp-bar mt-1.5"><div className="h-full bg-lime" style={{ width: `${pct}%` }} /></div>
            </div>
            {d.certificates[0] && (
              <div className="absolute bottom-16 left-0 flex items-center gap-2 surface px-3 py-2 text-sm">
                <PixelIcon name="star" className="text-lime" /> {CERT_LABEL[d.certificates[0].type] ?? "Başarım"} açıldı
              </div>
            )}
            {!d.avatar && (
              <Link href="/panel/karakter" className="absolute bottom-0 right-0 animate-blink font-pixel text-xs text-lime">▸ Karakterini yarat</Link>
            )}
          </div>
        </div>
      </section>

      {staff.length > 0 && (
        <nav aria-label="Görev menüsü" className="flex flex-wrap items-center gap-2">
          <span className="eyebrow mr-2">Görevli menüsü</span>
          {staff.map((x) => <Link key={x.href} href={x.href} className="btn-ghost">{x.label} ▸</Link>)}
        </nav>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* JAM geri sayımı: dramatik, geniş */}
        <section className="dark-island relative overflow-hidden pixel-corners bg-[radial-gradient(circle_at_20%_0%,rgba(196,245,66,0.18),transparent_55%),linear-gradient(135deg,#2a1260,#120c24)] p-6 lg:col-span-7">
          <p className="eyebrow">{ev?.phase ? `Aşama: ${PHASE_LABEL[ev.phase]}` : "Game Jam"}</p>
          {ev?.jam ? (
            <>
              <h2 className="mt-2 font-display text-3xl font-bold">{new Date(ev.jam.startsAt) > new Date() ? "Jam başlıyor" : "Teslime kalan süre"}</h2>
              <div className="mt-5"><JamClock to={(new Date(ev.jam.startsAt) > new Date() ? ev.jam.startsAt : ev.jam.endsAt).toISOString()} /></div>
            </>
          ) : (
            <p className="mt-3 text-muted">Jam tarihi açıklandığında geri sayım burada başlayacak.</p>
          )}
        </section>

        {/* Eğitim ilerlemesi */}
        <section className="surface p-6 lg:col-span-5">
          <p className="eyebrow">Eğitim ilerlemesi</p>
          {att && att.total === 0 ? (
            <p className="mt-3 text-muted">Henüz başlamış bir eğitim yok. İlk oturumdan sonra devam oranın burada görünecek.</p>
          ) : att ? (
            <>
              <div className="mt-3 flex items-end gap-3">
                <span className="font-display text-6xl font-bold leading-none">{Math.round(att.rate)}<span className="text-2xl text-muted">%</span></span>
                <span className={`mb-1 font-pixel text-xs ${att.meetsRequirement ? "text-lime" : "text-danger"}`}>{att.meetsRequirement ? "Sertifika yolunda" : "Eşiğin altında"}</span>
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

        {/* Görev hattı: yaklaşan eğitimler */}
        <section className="surface p-6 lg:col-span-5">
          <p className="eyebrow">Görev hattı</p>
          <ol className="mt-4 space-y-4 border-l-2 border-dashed border-line pl-5">
            {ev?.phases.map((ph) => (
              <li key={ph.type} className={`relative ${ph.state === "done" ? "opacity-60" : ""}`}>
                <span aria-hidden className={`absolute -left-[27px] top-1 h-3 w-3 ${ph.state === "now" ? "animate-blink bg-lime" : ph.state === "done" ? "bg-violet" : "bg-bg-2 ring-1 ring-line"}`} />
                <p className="font-semibold">{PHASE_LABEL[ph.type]} {ph.state === "done" && <span className="font-pixel text-xs text-lime">✓</span>}{ph.state === "now" && <span className="font-pixel text-xs text-lime"> · ŞU AN</span>}</p>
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
        <section className="surface p-6 lg:col-span-7">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">Takım</p>
            {ev?.team?.game && <span className="font-pixel text-xs text-muted">{ev.team.game.finalVersionId ? "Oyun teslim edildi ✓" : `Oyun: ${ev.team.game.title}`}</span>}
          </div>
          {ev?.team ? (
            <>
              <h2 className="mt-1 font-display text-2xl font-bold">{ev.team.name}</h2>
              <ul className="mt-4 flex flex-wrap items-end gap-4">
                {ev.team.members.map((m) => (
                  <li key={m.id} className="flex flex-col items-center">
                    <PixelAvatar config={m.avatar} title={m.firstName} className={`h-32 w-20 ${m.me ? "drop-shadow-[0_0_10px_rgba(196,245,66,0.6)]" : ""}`} />
                    <span className="mt-1 text-sm">{m.firstName}{m.me && <span className="text-lime"> (sen)</span>}</span>
                    <span className="font-pixel text-[0.6rem] uppercase text-muted">{CAT_LABEL[m.category]}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="mt-3 text-muted">Takımlar oluşturulduğunda ekibin burada sıraya girecek.</p>}
        </section>

        {/* Başarımlar */}
        <section className="surface p-6 lg:col-span-5">
          <p className="eyebrow">Başarımlar</p>
          <ul className="mt-4 grid grid-cols-3 gap-3">
            {[
              { on: p.counts.attendance > 0, label: "İlk ders" },
              { on: p.counts.teams > 0, label: "Takım oyuncusu" },
              { on: p.counts.games > 0, label: "Oyun teslim" },
              { on: p.level >= 5, label: "Creator" },
              { on: d.certificates.length > 0, label: "Sertifikalı" },
              { on: p.level >= 10, label: "Game Master" },
            ].map((a) => (
              <li key={a.label} className={`pixel-corners flex flex-col items-center gap-1.5 p-3 text-center ${a.on ? "bg-violet/25" : "bg-bg-2 opacity-50"}`}>
                <PixelIcon name={a.on ? "star" : "lock"} size={22} className={a.on ? "text-lime" : "text-muted"} />
                <span className="text-xs">{a.label}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Duyurular: oyun içi bildirim gibi */}
        <section className="lg:col-span-7">
          <p className="eyebrow mb-3">Bildirimler</p>
          <ul className="space-y-2">
            {d.announcements.length ? d.announcements.map((a, i) => (
              <li key={a.id} className={`pixel-corners flex gap-3 border-l-4 bg-panel p-4 ${i === 0 ? "border-lime" : "border-violet"}`}>
                <PixelIcon name="bell" size={18} className={i === 0 ? "mt-0.5 text-lime" : "mt-0.5 text-lavender"} />
                <div className="min-w-0">
                  <p className="font-semibold">{a.title}</p>
                  <p className="line-clamp-2 text-sm text-muted">{a.body}</p>
                </div>
                <time className="ml-auto shrink-0 font-pixel text-[0.6rem] text-muted">{dt.format(a.publishAt)}</time>
              </li>
            )) : <li className="surface p-4 text-muted">Yeni bildirim yok.</li>}
          </ul>
        </section>
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-10 font-pixel text-muted">Dünya yükleniyor…</p>}>
      <Dashboard />
    </Suspense>
  );
}
