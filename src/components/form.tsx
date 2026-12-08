"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/action";
import { BASES } from "@/modules/avatar/avatar.catalog";
import { PixelAvatar } from "./pixel-avatar";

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

export function ActionForm({ action, children, success }: { action: Action; children: (s: ActionState) => ReactNode; success?: ReactNode }) {
  const [state, formAction] = useActionState(action, null);
  if (state?.ok && success) return <div role="status" className="pixel-corners border-l-4 border-lime bg-lime/10 p-4 text-ink">{success}</div>;
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state?.error && (
        <p role="alert" className="pixel-corners border-l-4 border-danger bg-danger/10 p-3 text-sm text-danger">
          {state.error}
        </p>
      )}
      {children(state)}
    </form>
  );
}

export function Field({ name, label, type = "text", state, autoComplete, defaultValue }: { name: string; label: string; type?: string; state: ActionState; autoComplete?: string; defaultValue?: string }) {
  const err = state?.fieldErrors?.[name];
  return (
    <div>
      <label htmlFor={name} className="eyebrow mb-1.5 block">{label}</label>
      <input
        id={name} name={name} type={type} required autoComplete={autoComplete} defaultValue={defaultValue}
        aria-invalid={!!err} aria-describedby={err ? `${name}-err` : undefined}
        className="pixel-corners w-full bg-bg-2 px-3 py-2.5 text-ink outline-none focus-visible:ring-2 focus-visible:ring-lime aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger"
      />
      {err && <p id={`${name}-err`} className="mt-1 text-sm text-danger">{err}</p>}
    </div>
  );
}

export function Submit({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending}
      className="btn-primary w-full justify-center disabled:opacity-60">
      {pending ? "Lütfen bekleyin…" : children}
    </button>
  );
}
