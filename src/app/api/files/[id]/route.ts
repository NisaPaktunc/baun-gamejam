import { getPrincipal } from "@/lib/auth/current";
import { toSafeError } from "@/lib/errors";
import { readFileFor } from "@/modules/files/files.service";

const CACHE = { public: "public, max-age=86400, immutable", revalidate: "public, max-age=300", private: "private, no-store" } as const;

/** "bytes=a-b" aralığı; video oynatıcılar (özellikle iOS) parça parça ister. Geçersizse null. */
function parseRange(header: string | null, size: number) {
  const m = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start <= end && start < size ? { start, end } : null;
}

export async function GET(req: Request, ctx: RouteContext<"/api/files/[id]">) {
  const { id } = await ctx.params;
  try {
    const { meta, data, cache } = await readFileFor(await getPrincipal(), id);
    const range = meta.mime.startsWith("video/") ? parseRange(req.headers.get("range"), data.length) : null;
    const body = range ? data.subarray(range.start, range.end + 1) : data;
    return new Response(new Uint8Array(body), {
      status: range ? 206 : 200,
      headers: {
        "Content-Type": meta.mime,
        "Content-Length": String(body.length),
        "Content-Disposition": `${meta.visibility === "PRIVATE" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(meta.originalName)}`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": CACHE[cache],
        ...(meta.mime.startsWith("video/") && { "Accept-Ranges": "bytes" }),
        ...(range && { "Content-Range": `bytes ${range.start}-${range.end}/${data.length}` }),
      },
    });
  } catch (err) {
    const e = toSafeError(err);
    return Response.json({ error: e.message }, { status: e.status });
  }
}
