"use client";
import { useState } from "react";
import { BASES } from "@/modules/avatar/avatar.catalog";
import { ARCHETYPES, ARCHETYPE_KEYS, type ArchetypeKey } from "@/modules/team/archetypes";
import { PixelAvatar } from "@/components/pixel-avatar";

/**
 * Takım uyumu için iki karakter seçimi: ilk seçilen "asıl ben", ikincisi "ikinci yönüm".
 * Seçili karta tekrar tıklamak seçimi kaldırır. Değerler gizli alanlarla forma gider.
 */
export function CharacterPicker({ initial, error }: { initial?: { primary?: string | null; secondary?: string | null }; error?: string }) {
  const [primary, setPrimary] = useState<ArchetypeKey | null>((initial?.primary as ArchetypeKey) ?? null);
  const [secondary, setSecondary] = useState<ArchetypeKey | null>((initial?.secondary as ArchetypeKey) ?? null);
  const pick = (k: ArchetypeKey) => {
    if (k === primary) { setPrimary(secondary); setSecondary(null); return; }
    if (k === secondary) { setSecondary(null); return; }
    if (!primary) setPrimary(k);
    else setSecondary(k);
  };
  return (
    <div>
      <input type="hidden" name="primaryArchetype" value={primary ?? ""} />
      <input type="hidden" name="secondaryArchetype" value={secondary ?? ""} />
      <p className="mb-3 text-sm text-muted">
        Takım çalışmasında sana en çok benzeyen karakteri seç (<span className="text-lime">asıl ben</span>), sonra ikinci yönünü seç.
        Doğru ya da yanlış cevap yok; yalnızca birbirini tamamlayan takımlar kurmak için kullanılır.
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="list">
        {ARCHETYPE_KEYS.map((k) => {
          const a = ARCHETYPES[k];
          const tag = k === primary ? "Asıl ben" : k === secondary ? "İkinci yönüm" : null;
          return (
            <li key={k}>
              <button type="button" onClick={() => pick(k)} aria-pressed={!!tag}
                className={`pixel-corners flex h-full w-full flex-col items-center gap-2 p-3 text-center transition focus-visible:outline-2 focus-visible:outline-lime ${k === primary ? "bg-lime/20" : k === secondary ? "bg-violet/40" : "bg-bg-2 hover:bg-violet/20"}`}>
                <PixelAvatar config={BASES[k].preset} className="h-20 w-14" title={a.title} />
                <span className="font-display font-bold">{a.title}</span>
                <span className="text-xs text-muted">{a.blurb}</span>
                <span className={`text-xs font-semibold ${k === primary ? "text-lime" : "text-lavender"}`}>{tag ? `★ ${tag}` : " "}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
