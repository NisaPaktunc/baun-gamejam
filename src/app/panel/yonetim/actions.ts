"use server";
import { redirect } from "next/navigation";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { createEvent } from "@/modules/event/event.service";

export async function createEventAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const v = (k: string) => { const x = fd.get(k); return typeof x === "string" && x.trim() !== "" ? x : undefined; };
  let slug = "";
  const r = await runAction(async () => {
    const e = await createEvent(await getPrincipal(), { slug: v("slug"), name: v("name"), year: Number(v("year")), description: v("description"), location: v("location"), copyFromEventId: v("copyFrom") });
    slug = e.slug;
  });
  if (r?.ok && slug) redirect(`/panel/yonetim/${slug}`);
  return r;
}
