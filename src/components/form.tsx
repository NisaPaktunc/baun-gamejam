"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ActionState } from "@/lib/action";
import { BASES } from "@/modules/avatar/avatar.catalog";
import { PixelAvatar } from "./pixel-avatar";
import { useFormAction } from "./use-form-action";

type Action = (s: ActionState, fd: FormData) => Promise<ActionState>;

export function AuthCard({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <div aria-hidden className="mb-[-6px] flex items-end justify-center gap-1">
        {Object.values(BASES).map((b, i) => <PixelAvatar key={b.name} config={b.preset} className={`h-20 w-14 animate-float ${i % 2 ? "[animation-delay:.6s]" : ""}`} />)}
      </div>
      <div className="surface p-8">
        <h1 className="mb-6 font-display text-3xl font-bold tracking-tight">{title}</h1>
        {children}
      </div>
      {footer && <div className="mt-4 text-center text-sm text-muted [&_a]:text-lime">{footer}</div>}
    </main>
  );
}

const Pending = createContext<{ pending: boolean; progress: number | null }>({ pending: false, progress: null });

export function ActionForm({ action, children, success }: { action: Action; children: (s: ActionState) => ReactNode; success?: ReactNode }) {
  const { state, pending, progress, formProps } = useFormAction(action);
  if (state?.ok && success) return <div role="status" className="pixel-corners border-l-4 border-lime bg-lime/10 p-4 text-ink">{success}</div>;
  return (
    <form {...formProps} className="space-y-4" noValidate>
      {state?.error && (
        <p role="alert" className="pixel-corners border-l-4 border-danger bg-danger/10 p-3 text-sm text-danger">
          {state.error}
        </p>
      )}
      <Pending value={{ pending, progress }}>{children(state)}</Pending>
    </form>
  );
}

type FieldProps = {
  name: string; label: string; state: ActionState; type?: string; autoComplete?: string; defaultValue?: string | number;
  required?: boolean; hint?: string; accept?: string; as?: "input" | "textarea" | "select"; options?: { value: string; label: string }[];
  rows?: number; step?: string; min?: number; max?: number; maxLength?: number; placeholder?: string;
};
const INPUT = "pixel-corners w-full bg-bg-2 px-3 py-2.5 text-ink outline-none placeholder:text-muted/60 focus-visible:ring-2 focus-visible:ring-lime aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger file:mr-3 file:border-0 file:bg-violet file:px-3 file:py-1 file:text-ink";

export function Field({ name, label, state, type = "text", required = true, hint, as = "input", options, defaultValue, ...rest }: FieldProps) {
  const err = state?.fieldErrors?.[name];
  const common = {
    id: name, name, required, defaultValue, "aria-invalid": !!err,
    "aria-describedby": err ? `${name}-err` : hint ? `${name}-hint` : undefined, className: INPUT,
  };
  return (
    <div>
      <label htmlFor={name} className="eyebrow mb-1.5 block">{label}{!required && <span className="text-muted"> · isteğe bağlı</span>}</label>
      {as === "textarea" ? <textarea {...common} rows={rest.rows ?? 4} maxLength={rest.maxLength} placeholder={rest.placeholder} />
        : as === "select" ? (
          <select {...common}>
            <option value="">Seçin…</option>
            {options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : <input {...common} type={type} {...rest} />}
      {hint && !err && <p id={`${name}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
      {err && <p id={`${name}-err`} className="mt-1 text-sm text-danger">{err}</p>}
    </div>
  );
}

export function Submit({ children }: { children: ReactNode }) {
  const { pending, progress } = useContext(Pending);
  return (
    <button type="submit" disabled={pending} aria-busy={pending}
      className="btn-primary w-full justify-center disabled:opacity-60">
      {progress !== null ? `Dosya yükleniyor… %${progress}` : pending ? "Lütfen bekleyin…" : children}
    </button>
  );
}
