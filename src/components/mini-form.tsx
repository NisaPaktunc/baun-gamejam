"use client";
import { useActionState, useRef, type ReactNode } from "react";
import type { ActionState } from "@/lib/action";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;

/** Küçük satır içi form: başarıda kendini temizler, hatayı altında gösterir. */
export function MiniForm({ action, children, submit, className = "", ghost, confirm }: { action: Act; children: ReactNode; submit: string; className?: string; ghost?: boolean; confirm?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (s: ActionState, fd: FormData) => {
    const r = await action(s, fd);
    if (r?.ok) ref.current?.reset();
    return r;
  }, null);
  return (
    <form ref={ref} action={formAction} className={className} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {children}
      <button disabled={pending} className={`${ghost ? "btn-ghost" : "btn-primary py-2"} disabled:opacity-60`}>{pending ? "…" : submit}</button>
      {state?.error && <p role="alert" className="w-full text-sm text-danger">{state.error}{state.fieldErrors && ` ${Object.values(state.fieldErrors).join(" ")}`}</p>}
      {state?.ok && <p role="status" className="w-full text-sm text-lime">{state.fieldErrors?.info ?? "Kaydedildi."}</p>}
    </form>
  );
}

