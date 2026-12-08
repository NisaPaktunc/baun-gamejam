"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BASES, OPTION_LABELS, OPTIONS, SKIN_TONES, SWATCHES, itemKey, type AvatarConfig, type Category } from "@/modules/avatar/avatar.catalog";
import { GRID, renderAvatar, type View } from "@/modules/avatar/avatar.render";
import type { Progress } from "@/modules/avatar/avatar.service";
import { PixelIcon } from "@/components/pixel-icon";
import { saveAvatarAction } from "./actions";

type Cfg = AvatarConfig & { name: string };
type Tab = "base" | "hair" | "face" | "top" | "bottom" | "shoes" | "accessory";

const TABS: { id: Tab; label: string }[] = [
  { id: "base", label: "Karakter" }, { id: "hair", label: "Saç" }, { id: "face", label: "Yüz" },
  { id: "top", label: "Üst" }, { id: "bottom", label: "Alt" }, { id: "shoes", label: "Ayakkabı" }, { id: "accessory", label: "Aksesuar" },
];
/** Küçük resim kırpması: seçilen parçaya yakınlaşır. */
const CROP: Record<string, string> = { hair: "6 0 20 20", eyes: "8 6 16 12", brows: "8 6 16 12", accessory: "4 0 24 24", top: "3 16 26 18", bottom: "6 30 20 16", shoes: "6 38 20 10" };
const COLOR_FIELD: Partial<Record<Tab, keyof AvatarConfig>> = { hair: "hairColor", top: "topColor", bottom: "bottomColor", accessory: "accessoryColor" };

function Sprite({ cfg, view = "front", viewBox, className }: { cfg: AvatarConfig; view?: View; viewBox?: string; className?: string }) {
  return (
    <svg viewBox={viewBox ?? `0 0 ${GRID.w} ${GRID.h}`} shapeRendering="crispEdges" className={className} aria-hidden>
      {renderAvatar(cfg, view).map(([x, y, w, h, f], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={f} />)}
    </svg>
  );
}

export function Studio({ initial, isNew, progress, unlocks }: { initial: Cfg; isNew: boolean; progress: Progress; unlocks: Record<string, number> }) {
  const router = useRouter();
  const [cfg, setCfg] = useState<Cfg>(initial);
  const [tab, setTab] = useState<Tab>(isNew ? "base" : "hair");
  const [view, setView] = useState<View>("front");
  const [zoom, setZoom] = useState(1);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const lockOf = (cat: Category, opt: string) => {
    const need = unlocks[itemKey(cat, opt)];
    return need && need > progress.level ? need : null;
  };
  const set = (patch: Partial<Cfg>) => { setCfg((c) => ({ ...c, ...patch })); setMsg(null); };
  const pct = progress.nextXp ? Math.round(((progress.xp - progress.levelXp) / (progress.nextXp - progress.levelXp)) * 100) : 100;

  const randomize = () => {
    const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
    const free = (cat: Category) => OPTIONS[cat].filter((o) => !lockOf(cat, o));
    set({
      skin: pick(SKIN_TONES), hair: pick(free("hair")), hairColor: pick(SWATCHES), eyes: pick(free("eyes")), brows: pick(free("brows")),
      top: pick(free("top")), topColor: pick(SWATCHES), bottom: pick(free("bottom")), bottomColor: pick(SWATCHES),
      shoes: pick(free("shoes")), accessory: pick(free("accessory")), accessoryColor: pick(SWATCHES),
    });
  };
  const save = () => start(async () => {
    const r = await saveAvatarAction(cfg);
    if (r?.ok) { setMsg({ ok: true, text: "Karakter kaydedildi!" }); router.push("/panel"); router.refresh(); }
    else setMsg({ ok: false, text: r?.fieldErrors?.name ?? r?.error ?? "Kaydedilemedi." });
  });

  const optionCats: Category[] = useMemo(() => (tab === "face" ? ["eyes", "brows"] : tab === "base" ? [] : [tab as Category]), [tab]);

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_440px] lg:px-8">
      {/* Sahne */}
      <section className="relative flex min-h-[520px] flex-col overflow-hidden pixel-corners bg-gradient-to-b from-panel-2 to-bg-2">
        <header className="relative z-10 flex flex-wrap items-start justify-between gap-4 p-5">
          <div>
            <p className="eyebrow">Karakter stüdyosu</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight md:text-4xl">{isNew ? "Kahramanını yarat." : "Görünümünü yenile."}</h1>
          </div>
          <div className="min-w-48 surface p-3">
            <div className="flex items-baseline justify-between font-pixel text-xs"><span className="text-lime">SV {progress.level}</span><span className="text-muted">{progress.title}</span></div>
            <div className="xp-bar mt-2"><div className="h-full bg-lime" style={{ width: `${pct}%` }} /></div>
            <p className="mt-1 text-right font-pixel text-[0.65rem] text-muted">{progress.xp} XP{progress.nextXp ? ` / ${progress.nextXp}` : " · MAKS"}</p>
          </div>
        </header>

        <div className="relative flex flex-1 items-end justify-center">
          <div aria-hidden className="absolute bottom-10 h-16 w-72 rounded-[50%] bg-violet/40 blur-2xl" />
          <div aria-hidden className="absolute bottom-12 h-6 w-56 rounded-[50%] border-2 border-lime/50 bg-lime/10" />
          <div className="relative mb-14 transition-transform duration-300" style={{ transform: `scale(${zoom})`, transformOrigin: "50% 100%" }}>
            <Sprite cfg={cfg} view={view} className="h-[360px] w-[240px] animate-float drop-shadow-[0_12px_24px_rgba(124,58,237,0.45)] md:h-[510px] md:w-[340px]" />
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 p-4">
          <button className="btn-ghost" onClick={() => setView((v) => (v === "front" ? "back" : "front"))} aria-label="Karakteri döndür">⟲ {view === "front" ? "Arkası" : "Önü"}</button>
          <button className="btn-ghost" onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.15).toFixed(2)))} aria-label="Uzaklaştır">−</button>
          <button className="btn-ghost" onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.15).toFixed(2)))} aria-label="Yakınlaştır">+</button>
          <button className="btn-ghost" onClick={randomize}><PixelIcon name="bolt" />Rastgele</button>
          <button className="btn-ghost" onClick={() => set(initial)}>Sıfırla</button>
        </div>
      </section>

      {/* Özelleştirme paneli */}
      <section className="flex flex-col gap-4">
        <div role="tablist" aria-label="Kategoriler" className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={`pixel-corners px-3 py-2 font-pixel text-xs uppercase tracking-wider transition ${tab === t.id ? "bg-violet text-ink" : "bg-panel text-muted hover:text-ink"}`}>{t.label}</button>
          ))}
        </div>

        <div className="surface flex-1 space-y-5 p-4">
          {tab === "base" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Object.entries(BASES).map(([key, b]) => {
                const active = cfg.base === key;
                return (
                  <button key={key} onClick={() => set({ ...b.preset })} aria-pressed={active}
                    className={`pixel-corners group flex flex-col items-center bg-bg-2 p-2 text-left transition ${active ? "ring-2 ring-lime ring-inset" : "hover:bg-panel-2"}`}>
                    <Sprite cfg={b.preset} className="h-28 w-20 transition group-hover:-translate-y-1" />
                    <span className="mt-1 font-pixel text-sm">{b.name}</span>
                    <span className="text-center text-[0.7rem] leading-snug text-muted">{b.tagline}</span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "face" && (
            <Swatches label="Ten rengi" colors={SKIN_TONES} value={cfg.skin} onPick={(c) => set({ skin: c })} />
          )}

          {optionCats.map((cat) => (
            <div key={cat}>
              {optionCats.length > 1 && <p className="eyebrow mb-2">{cat === "eyes" ? "Gözler" : "Kaşlar"}</p>}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {OPTIONS[cat].map((o) => {
                  const lock = lockOf(cat, o);
                  const active = cfg[cat] === o;
                  return (
                    <button key={o} disabled={!!lock} onClick={() => set({ [cat]: o } as Partial<Cfg>)} aria-pressed={active}
                      title={lock ? `Seviye ${lock} ile açılır` : OPTION_LABELS[o]}
                      className={`pixel-corners relative flex flex-col items-center bg-bg-2 p-1.5 transition ${active ? "ring-2 ring-lime ring-inset" : "hover:bg-panel-2"} disabled:cursor-not-allowed`}>
                      <Sprite cfg={{ ...cfg, [cat]: o, ...(cat === "hair" && cfg.accessory !== "glasses" && cfg.accessory !== "earring" ? { accessory: "none" } : {}) }} viewBox={CROP[cat]} className={`aspect-square w-full ${lock ? "opacity-30 grayscale" : ""}`} />
                      <span className="mt-1 text-[0.7rem] text-muted">{OPTION_LABELS[o]}</span>
                      {lock && (
                        <span className="absolute inset-x-0 top-1/3 flex flex-col items-center gap-0.5 font-pixel text-[0.65rem] text-lime">
                          <PixelIcon name="lock" size={14} />SV {lock}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {COLOR_FIELD[tab] && (
            <Swatches label="Renk" colors={SWATCHES} value={cfg[COLOR_FIELD[tab]!]} onPick={(c) => set({ [COLOR_FIELD[tab]!]: c } as Partial<Cfg>)} />
          )}
        </div>

        <div className="surface space-y-3 p-4">
          <label className="block">
            <span className="eyebrow">Karakter adı</span>
            <input value={cfg.name} maxLength={24} onChange={(e) => set({ name: e.target.value })}
              className="pixel-corners mt-1.5 w-full bg-bg-2 px-3 py-2.5 text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-lime" placeholder="Örn. Piksel Usta" />
          </label>
          {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-lime" : "text-danger"}`}>{msg.text}</p>}
          <button className="btn-primary w-full justify-center" onClick={save} disabled={pending}>{pending ? "Kaydediliyor…" : "Karakteri kaydet ▸"}</button>
        </div>
      </section>
    </main>
  );
}

function Swatches({ label, colors, value, onPick }: { label: string; colors: readonly string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div>
      <p className="eyebrow mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button key={c} onClick={() => onPick(c)} aria-label={`Renk ${c}`} aria-pressed={value === c}
            className={`h-8 w-8 pixel-corners transition hover:scale-110 ${value === c ? "ring-2 ring-lime ring-offset-2 ring-offset-panel" : ""}`} style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}
