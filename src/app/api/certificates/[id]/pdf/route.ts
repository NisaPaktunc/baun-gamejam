import { getPrincipal } from "@/lib/auth/current";
import { toSafeError } from "@/lib/errors";
import { certificatePdf } from "@/modules/certificate/certificate.service";

export async function GET(_req: Request, ctx: RouteContext<"/api/certificates/[id]/pdf">) {
  const { id } = await ctx.params;
  try {
    const pdf = await certificatePdf(await getPrincipal(), id);
    return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="belge-${id}.pdf"`, "Cache-Control": "private, no-store" } });
  } catch (err) {
    const e = toSafeError(err);
    return Response.json({ error: e.message }, { status: e.status });
  }
}
