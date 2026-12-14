import type { NavItem } from "@/components/game-nav";
import type { Principal } from "@/lib/authz";

/** Menü öğeleri yalnızca kolaylık içindir; asıl yetki her sayfada ve serviste sunucuda kontrol edilir. */
export function navItemsFor(p: Principal | null): NavItem[] {
  const has = (...r: string[]) => !!p?.roles.some((x) => r.includes(x.role));
  const student = has("PARTICIPANT", "APPLICANT") || !has("SYSTEM_ADMIN", "ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY");
  const items: (NavItem | false)[] = [
    { href: "/panel", label: "Üs", icon: "base" },
    has("SYSTEM_ADMIN", "ORGANIZER") && { href: "/panel/yonetim", label: "Yönetim", icon: "gear" },
    has("INSTRUCTOR", "ASSISTANT_INSTRUCTOR") && { href: "/panel/egitim", label: "Eğitim", icon: "qr" },
    has("JURY") && { href: "/panel/juri", label: "Jüri", icon: "scale" },
    has("SYSTEM_ADMIN") && { href: "/panel/kullanicilar", label: "Kullanıcı", icon: "user" },
    student && { href: "/panel/karakter", label: "Karakter", icon: "hero" },
    has("PARTICIPANT") && { href: "/panel/kamp", label: "Kamp", icon: "book" },
    has("PARTICIPANT") && { href: "/panel/takim", label: "Takım", icon: "team" },
    student && { href: "/panel/basvurularim", label: "Başvuru", icon: "scroll" },
    { href: "/panel/bildirimler", label: "Bildirim", icon: "bell" },
    { href: "/panel/sertifikalar", label: "Belgeler", icon: "star" },
    { href: "/galeri", label: "Galeri", icon: "camera" },
    { href: "/oyunlar", label: "Oyunlar", icon: "bolt" },
    { href: "/panel/profil", label: "Profil", icon: "user" },
  ];
  return items.filter((x): x is NavItem => !!x);
}
