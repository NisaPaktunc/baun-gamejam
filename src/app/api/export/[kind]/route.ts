import { z } from "zod";
import { getPrincipal } from "@/lib/auth/current";
import type { Principal } from "@/lib/authz";
import { toSafeError } from "@/lib/errors";
import { exportApplicationsCsv } from "@/modules/application/application.service";
import { dashboardCsv } from "@/modules/report/report.service";
import { eventReportPdf } from "@/modules/report/report-pdf";
import { budgetCsv } from "@/modules/budget/budget.service";
import { payoutReportCsv } from "@/modules/training/payout.service";

/** CSV ve PDF dışa aktarma: yetki her serviste ayrıca kontrol edilir; dosya önbelleğe alınmaz. */
const EXPORTS: Record<"basvurular" | "rapor" | "butce" | "hakedis", (p: Principal | null, eventId: string, filter: unknown) => Promise<string>> = { basvurular: exportApplicationsCsv, rapor: dashboardCsv, butce: budgetCsv, hakedis: payoutReportCsv };

export async function GET(req: Request, ctx: RouteContext<"/api/export/[kind]">) {
  try {
    const { kind } = await ctx.params;
    const q = new URL(req.url).searchParams;
    const eventId = z.string().cuid().parse(q.get("event"));
    const filter = { category: q.get("kategori") ?? undefined, grade: q.get("sinif") || undefined, facultyId: q.get("fakulte") ?? undefined };
    if (kind === "rapor-pdf") {
      const pdf = await eventReportPdf(await getPrincipal(), eventId, filter);
      return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="rapor.pdf"', "Cache-Control": "private, no-store" } });
    }
    const fn = EXPORTS[z.enum(Object.keys(EXPORTS) as [keyof typeof EXPORTS]).parse(kind)];
    const csv = await fn(await getPrincipal(), eventId, filter);
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}.csv"`, "Cache-Control": "private, no-store" } });
  } catch (err) {
    const e = toSafeError(err);
    return Response.json({ error: e.message }, { status: e.status });
  }
}
