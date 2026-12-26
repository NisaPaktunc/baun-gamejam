import { getPrincipal, requestMeta } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { errorResponse } from "@/lib/route";
import { startUpload } from "@/modules/files/upload.service";

/** Parçalı yükleme başlatır: `{ name, size }` → `{ id }`. */
export async function POST(req: Request) {
  try {
    const input = await req.json().catch(() => { throw new AppError("VALIDATION", "Geçersiz istek."); });
    return Response.json(await startUpload(await getPrincipal(), input, await requestMeta()), { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
