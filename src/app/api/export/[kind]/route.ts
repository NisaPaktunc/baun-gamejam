import { z } from "zod";
import { getPrincipal } from "@/lib/auth/current";
import { toSafeError } from "@/lib/errors";
import { exportApplicationsCsv } from "@/modules/application/application.service";
import { dashboardCsv } from "@/modules/report/report.service";
import { eventReportPdf } from "@/modules/report/report-pdf";
import { budgetCsv } from "@/modules/budget/budget.service";
import { payoutReportCsv } from "@/modules/training/payout.service";

/** CSV ve PDF dışa aktarma: yetki her serviste ayrıca kontrol edilir; dosya önbelleğe alınmaz. */
const EXPORTS = { basvurular: exportApplicationsCsv, rapor: dashboardCsv, butce: budgetCsv, hakedis: payoutReportCsv } as const;

export async function GET(req: Request, ctx: RouteContext<"/api/export/[kind]">) {
  try {
    const { kind } = await ctx.params;
    if (kind === "rapor-pdf") {
      const pdf = await eventReportPdf(await getPrincipal(), z.string().cuid().parse(new URL(req.url).searchParams.get("event")));
      return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="rapor.pdf"', "Cache-Control": "private, no-store" } });
    }
    const fn = EXPORTS[z.enum(Object.keys(EXPORTS) as [keyof typeof EXPORTS]).parse(kind)];
    const eventId = z.string().cuid().parse(new URL(req.url).searchParams.get("event"));
    const csv = await fn(await getPrincipal(), eventId);
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}.csv"`, "Cache-Control": "private, no-store" } });
  } catch (err) {
    const e = toSafeError(err);
    return Response.json({ error: e.message }, { status: e.status });
  }
}
