import { streamBody } from "@/lib/route";
import { loadBuild, safeEntryPath, SANDBOX_HEADERS, verifyPlayToken } from "@/modules/play/play";

export async function GET(_req: Request, ctx: RouteContext<"/api/play/[token]/[...path]">) {
  const { token, path } = await ctx.params;
  const versionId = verifyPlayToken(token);
  const entry = safeEntryPath(path);
  if (!versionId || !entry) return new Response("Not found", { status: 404 });
  const files = await loadBuild(versionId);
  const data = files?.[entry.path];
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(streamBody(data), { headers: { ...SANDBOX_HEADERS, "Content-Type": entry.mime } });
}
