"use client";
import { useActionState } from "react";
import { respondAction } from "./actions";

export function RespondButtons({ applicationId }: { applicationId: string }) {
  const [state, action, pending] = useActionState(respondAction, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="applicationId" value={applicationId} />
      <button name="accept" value="1" disabled={pending} className="btn-primary py-2">Katılıyorum ▸</button>
      <button name="accept" value="0" disabled={pending} className="btn-ghost">Katılamayacağım</button>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
