"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** 5 ana grup; her grubun sayfaları altında ikinci satırda. Adresler değişmez, yalnızca gruplanır. */
const GROUPS: { label: string; pages: [path: string, label: string][] }[] = [
  { label: "Genel", pages: [["", "Özet"], ["duyurular", "Duyuru ve e-posta"]] },
  { label: "Başvurular", pages: [["basvurular", "Başvurular"]] },
  { label: "Eğitim", pages: [["egitim-juri", "Program, ekip ve jüri"], ["hakedis", "Eğitmen ücretleri"]] },
  { label: "Jam ve sonuçlar", pages: [["takimlar", "Takımlar"], ["jam", "Tema ve süre"], ["sonuclar", "Sonuçlar ve belgeler"], ["medya", "Fotoğraf ve videolar"]] },
  { label: "Ayarlar ve diğer", pages: [["ayarlar", "Ayarlar"], ["butce", "Bütçe ve malzeme"], ["denetim", "İşlem geçmişi"]] },
];

export function ManageTabs({ base }: { base: string }) {
  const current = usePathname().slice(base.length + 1).split("/")[0];
  const group = GROUPS.find((g) => g.pages.some(([p]) => p === current)) ?? GROUPS[0];
  const href = (p: string) => (p ? `${base}/${p}` : base);
  return (
    <div className="mt-5 space-y-3">
      <nav aria-label="Yönetim bölümleri" className="flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <Link key={g.label} href={href(g.pages[0][0])} aria-current={g === group ? "true" : undefined}
            className={`pixel-corners px-4 py-2.5 text-sm font-semibold ${g === group ? "bg-violet text-white" : "bg-panel text-muted hover:bg-panel-2 hover:text-ink"}`}>{g.label}</Link>
        ))}
      </nav>
      {group.pages.length > 1 && (
        <nav aria-label={`${group.label} sayfaları`} className="flex flex-wrap gap-x-6 gap-y-1 border-b border-line">
          {group.pages.map(([p, label]) => (
            <Link key={p} href={href(p)} aria-current={p === current ? "page" : undefined}
              className={`-mb-px border-b-2 py-2 text-sm ${p === current ? "border-lime text-ink" : "border-transparent text-muted hover:text-ink"}`}>{label}</Link>
          ))}
        </nav>
      )}
    </div>
  );
}
