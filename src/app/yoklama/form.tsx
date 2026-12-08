"use client";
import { useActionState } from "react";
import { checkInAction } from "./actions";

export function CheckIn({ code }: { code: string }) {
  const [state, action, pending] = useActionState(checkInAction, null);
  if (state?.ok) return <p role="status" className="pixel-corners bg-lime/15 p-6 text-center font-pixel text-lg text-lime">✓ {state.fieldErrors?.info}</p>;
  return (
    <form action={action} className="space-y-3 text-center">
      <input type="hidden" name="code" value={code} />
      <button disabled={pending} className="btn-primary glow-lime w-full justify-center text-base">{pending ? "Kontrol ediliyor…" : "Buradayım ▸"}</button>
      {state?.error && <p role="alert" className="text-danger">{state.error}</p>}
    </form>
  );
}
