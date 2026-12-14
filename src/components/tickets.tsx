import { MiniForm } from "@/components/mini-form";
import { Badge, Empty, fmtDate } from "@/components/ui";
import { ticketAction } from "@/app/panel/yonetim/[slug]/actions";

const ST: Record<string, { l: string; t: "danger" | "violet" | "lime" }> = { OPEN: { l: "Açık", t: "danger" }, IN_PROGRESS: { l: "İlgileniliyor", t: "violet" }, RESOLVED: { l: "Çözüldü", t: "lime" } };

/** Mentor çağrıları listesi (organizatör Jam sekmesi ve eğitmen paneli). */
export function TicketList({ tickets }: { tickets: { id: string; body: string; status: string; createdAt: Date; assignee: string | null; team: { name: string } }[] }) {
  if (!tickets.length) return <Empty>Destek talebi yok.</Empty>;
  return (
    <ul className="space-y-2">
      {tickets.map((t) => (
        <li key={t.id} className="pixel-corners flex flex-wrap items-center gap-3 bg-bg-2 p-3">
          <span className="min-w-0 flex-1"><span className="font-semibold">{t.team.name}</span> <span className="text-muted">· {fmtDate.format(t.createdAt)}{t.assignee ? ` · ${t.assignee}` : ""}</span><span className="block text-sm">{t.body}</span></span>
          <Badge tone={ST[t.status].t}>{ST[t.status].l}</Badge>
          {t.status === "OPEN" && <MiniForm action={ticketAction} submit="Üstlen" ghost className="flex"><input type="hidden" name="ticketId" value={t.id} /><input type="hidden" name="status" value="IN_PROGRESS" /></MiniForm>}
          {t.status !== "RESOLVED" && <MiniForm action={ticketAction} submit="Çözüldü" ghost className="flex"><input type="hidden" name="ticketId" value={t.id} /><input type="hidden" name="status" value="RESOLVED" /></MiniForm>}
        </li>
      ))}
    </ul>
  );
}
