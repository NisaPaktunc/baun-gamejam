import type { NavItem } from "@/components/game-nav";
import type { Principal } from "@/lib/authz";

/** Telefonda alt çubuğa sığan öğe sayısı ("Diğer" hariç). */
const MAX_PRIMARY = 4;

/**
 * Menü: her rolün en çok kullandığı en fazla 4 öğe önde, gerisi "Diğer" altında.
 * Yalnızca kolaylık içindir; asıl yetki her sayfada ve serviste sunucuda kontrol edilir.
 */
export function navItemsFor(p: Principal | null, unread = 0): { primary: NavItem[]; more: NavItem[] } {
  const has = (...r: string[]) => !!p?.roles.some((x) => r.includes(x.role));
  const student = has("PARTICIPANT", "APPLICANT") || !has("SYSTEM_ADMIN", "ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY");
  const keep = (xs: (NavItem | false)[]) => xs.filter((x): x is NavItem => !!x);
  const applications: NavItem = { href: "/panel/basvurularim", label: "Başvurum", icon: "scroll" };
  // Önem sırasıyla role özel sayfalar.
  const work = keep([
    has("SYSTEM_ADMIN", "ORGANIZER") && { href: "/panel/yonetim", label: "Yönetim", icon: "gear" },
    has("INSTRUCTOR", "ASSISTANT_INSTRUCTOR") && { href: "/panel/egitim", label: "Derslerim", icon: "qr" },
    has("JURY") && { href: "/panel/juri", label: "Jüri", icon: "scale" },
    has("PARTICIPANT") && { href: "/panel/kamp", label: "Eğitim", icon: "book" },
    has("PARTICIPANT") && { href: "/panel/takim", label: "Takım", icon: "team" },
    has("SYSTEM_ADMIN") && { href: "/panel/kullanicilar", label: "Kullanıcılar", icon: "user" },
    has("SYSTEM_ADMIN") && { href: "/panel/denetim", label: "İşlem kayıtları", icon: "scroll" },
    student && !has("PARTICIPANT") && applications,
  ]);
  const room = MAX_PRIMARY - 2; // ana sayfa ve bildirimler her zaman önde
  return {
    primary: [
      { href: "/panel", label: "Ana sayfa", icon: "base" },
      ...work.slice(0, room),
      { href: "/panel/bildirimler", label: "Bildirimler", icon: "bell", badge: unread },
    ],
    more: keep([
      ...work.slice(room),
      student && has("PARTICIPANT") && applications,
      student && { href: "/panel/karakter", label: "Karakterim", icon: "hero" },
      { href: "/panel/sertifikalar", label: "Belgelerim", icon: "star" },
      { href: "/etkinlikler", label: "Etkinlikler", icon: "map" },
      { href: "/oyunlar", label: "Oyunlar", icon: "bolt" },
      { href: "/galeri", label: "Galeri", icon: "camera" },
      { href: "/panel/profil", label: "Profil", icon: "user" },
    ]),
  };
}
