"use client";
import { useActionState } from "react";
import { voteAction } from "./actions";

export function VoteButton({ gameId }: { gameId: string }) {
  const [state, action, pending] = useActionState(voteAction, null);
  if (state?.ok) return <p role="status" className="font-pixel text-sm text-lime">★ Oyun kaydedildi, teşekkürler!</p>;
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="gameId" value={gameId} />
      <button disabled={pending} className="btn-primary glow-lime">★ Halkın favorisi oyu ver</button>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
