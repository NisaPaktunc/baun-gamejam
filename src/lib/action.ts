import { ZodError } from "zod";
import { toSafeError } from "./errors";

export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | null;

/** Server action sarmalayıcı: Zod ve AppError hatalarını güvenli forma çevirir, ayrıntı sızdırmaz. */
export async function runAction(fn: () => Promise<void | ActionState>): Promise<ActionState> {
  try {
    return (await fn()) ?? { ok: true };
  } catch (err) {
    if (err instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const i of err.issues) fieldErrors[String(i.path[0] ?? "form")] ??= i.message;
      return { error: "Lütfen formu kontrol edin.", fieldErrors };
    }
    if (err && typeof err === "object" && "digest" in err) throw err; // redirect/notFound
    const safe = toSafeError(err);
    if (safe.status === 500) console.error("[action]", err instanceof Error ? err.name : "unknown");
    return { error: safe.message };
  }
}
