import { ZodError } from "zod";
import { AppError, toSafeError } from "./errors";

/** Route hatası → güvenli JSON yanıtı. */
export function errorResponse(err: unknown) {
  const e = toSafeError(err instanceof ZodError ? new AppError("VALIDATION", "Geçersiz istek.") : err);
  return Response.json({ error: e.message }, { status: e.status });
}

const STREAM_CHUNK = 1024 * 1024;

/** İçeriği akış olarak döner: Vercel, tek parça yanıtı ~4,5 MB ile sınırlar; akışta bu sınır yoktur. */
export function streamBody(data: Uint8Array): ReadableStream<Uint8Array> {
  let pos = 0;
  return new ReadableStream({
    pull(c) {
      if (pos < data.length) c.enqueue(new Uint8Array(data.subarray(pos, (pos += STREAM_CHUNK))));
      if (pos >= data.length) c.close();
    },
  });
}
