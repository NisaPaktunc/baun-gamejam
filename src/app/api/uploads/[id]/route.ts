import { getPrincipal } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { errorResponse } from "@/lib/route";
import { putChunk } from "@/modules/files/upload.service";
import { CHUNK_BYTES } from "@/modules/files/upload.shared";

/** Dosyanın `?i=` sıralı parçasını (ham bayt) saklar. */
export async function PUT(req: Request, ctx: RouteContext<"/api/uploads/[id]">) {
  const { id } = await ctx.params;
  try {
    if (!(Number(req.headers.get("content-length")) <= CHUNK_BYTES)) throw new AppError("VALIDATION", "Dosya parçası çok büyük.");
    await putChunk(await getPrincipal(), id, new URL(req.url).searchParams.get("i"), Buffer.from(await req.arrayBuffer()));
    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(err);
  }
}
