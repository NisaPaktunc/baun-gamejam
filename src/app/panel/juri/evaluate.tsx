"use client";
import { useFormAction } from "@/components/use-form-action";
import { evaluateAction } from "./actions";

type C = { id: string; name: string; weight: number; minScore: number; maxScore: number };

export function EvaluateForm({ gameId, criteria, scores, feedback, locked }: { gameId: string; criteria: C[]; scores: Record<string, number>; feedback: string; locked: boolean }) {
  const { state, pending, formProps } = useFormAction(evaluateAction);
  const disabled = locked || pending;
  return (
    <form {...formProps} className="space-y-3">
      <input type="hidden" name="gameId" value={gameId} />
      {criteria.map((c) => (
        <label key={c.id} className="grid items-center gap-2 sm:grid-cols-[1fr_auto]">
          <span className="text-sm">{c.name} <span className="text-muted">({c.minScore}–{c.maxScore}, ağırlık {c.weight})</span></span>
          <input type="number" name={`c.${c.id}`} min={c.minScore} max={c.maxScore} step="0.5" defaultValue={scores[c.id]} disabled={locked}
            className="pixel-corners w-24 bg-bg-2 px-3 py-2 text-ink outline-none focus-visible:ring-2 focus-visible:ring-lime disabled:opacity-60" />
        </label>
      ))}
      <textarea name="feedback" rows={3} maxLength={5000} defaultValue={feedback} disabled={locked} placeholder="Takıma geri bildirim"
        className="pixel-corners w-full bg-bg-2 px-3 py-2.5 text-ink outline-none focus-visible:ring-2 focus-visible:ring-lime disabled:opacity-60" aria-label="Geri bildirim" />
      {!locked && (
        <div className="flex flex-wrap gap-2">
          <button name="intent" value="draft" disabled={disabled} className="btn-ghost">Taslak kaydet</button>
          <button name="intent" value="submit" disabled={disabled} className="btn-primary py-2" onClick={(e) => { if (!window.confirm("Gönderilen değerlendirme değiştirilemez. Gönderilsin mi?")) e.preventDefault(); }}>Gönder ▸</button>
        </div>
      )}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-lime">{state.fieldErrors?.info}</p>}
    </form>
  );
}
