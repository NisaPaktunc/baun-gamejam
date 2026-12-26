"use client";
import { useRef, type ReactNode } from "react";
import type { ActionState } from "@/lib/action";
import { useFormAction } from "./use-form-action";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;

/** Küçük satır içi form: başarıda kendini temizler, hatayı altında gösterir. */
export function MiniForm({ action, children, submit, className = "", ghost, confirm }: { action: Act; children: ReactNode; submit: string; className?: string; ghost?: boolean; confirm?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const { state, pending, progress, formProps } = useFormAction(async (s, fd) => {
    const r = await action(s, fd);
    if (r?.ok && ref.current) {
      // Seçim kutuları sıfırlanınca eski değere dönmesin: kaydedilen seçim yeni varsayılan olur.
      for (const s of ref.current.querySelectorAll("select")) for (const o of s.options) o.defaultSelected = o.selected;
      ref.current.reset();
    }
    return r;
  });
  return (
    <form ref={ref} action={formProps.action} className={className} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); formProps.onSubmit(e); }}>
      {children}
      <button disabled={pending} className={`${ghost ? "btn-ghost" : "btn-primary py-2"} disabled:opacity-60`}>{progress !== null ? `Yükleniyor… %${progress}` : pending ? "…" : submit}</button>
      {state?.error && <p role="alert" className="w-full text-sm text-danger">{state.error}{state.fieldErrors && ` ${Object.values(state.fieldErrors).join(" ")}`}</p>}
      {state?.ok && <p role="status" className="w-full text-sm text-lime">{state.fieldErrors?.info ?? "Kaydedildi."}</p>}
    </form>
  );
}

