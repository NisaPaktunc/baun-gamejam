import { getPrincipal } from "@/lib/auth/current";
import { toSafeError } from "@/lib/errors";
import { readFileFor } from "@/modules/files/files.service";

export async function GET(_req: Request, ctx: RouteContext<"/api/files/[id]">) {
  const { id } = await ctx.params;
  try {
    const { meta, data } = await readFileFor(await getPrincipal(), id);
    const isPrivate = meta.visibility === "PRIVATE";
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": meta.mime,
        "Content-Length": String(meta.size),
        "Content-Disposition": `${isPrivate ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(meta.originalName)}`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": isPrivate ? "private, no-store" : "public, max-age=86400, immutable",
      },
    });
  } catch (err) {
    const e = toSafeError(err);
    return Response.json({ error: e.message }, { status: e.status });
  }
}
