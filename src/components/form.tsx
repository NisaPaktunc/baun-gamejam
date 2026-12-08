"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/action";

type Action = (s: ActionState, fd: FormData) => Promise<ActionState>;

export function AuthCard({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <div className="rounded-2xl border border-black/10 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-neutral-900">
        <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
        {children}
      </div>
      {footer && <div className="mt-4 text-center text-sm text-neutral-600 dark:text-neutral-400">{footer}</div>}
    </main>
  );
}

export function ActionForm({ action, children, success }: { action: Action; children: (s: ActionState) => ReactNode; success?: ReactNode }) {
  const [state, formAction] = useActionState(action, null);
  if (state?.ok && success) return <div role="status" className="rounded-lg bg-emerald-50 p-4 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">{success}</div>;
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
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
      <label htmlFor={name} className="mb-1 block text-sm font-medium">{label}</label>
      <input
        id={name} name={name} type={type} required autoComplete={autoComplete} defaultValue={defaultValue}
        aria-invalid={!!err} aria-describedby={err ? `${name}-err` : undefined}
        className="w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 aria-[invalid=true]:border-red-500 dark:border-white/20"
      />
      {err && <p id={`${name}-err`} className="mt-1 text-sm text-red-600 dark:text-red-400">{err}</p>}
    </div>
  );
}

export function Submit({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending}
      className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60">
      {pending ? "Lütfen bekleyin…" : children}
    </button>
  );
}
