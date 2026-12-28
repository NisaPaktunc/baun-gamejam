import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { db } from "@/lib/db";
import { fitSize, loadFonts } from "@/lib/pdf";
import type { Principal } from "@/lib/authz";
import { eventDashboard } from "./report.service";

const TR: Record<string, string> = {
  SUBMITTED: "Gönderildi", UNDER_REVIEW: "İnceleniyor", ACCEPTED: "Kabul", WAITLISTED: "Yedek", REJECTED: "Ret", WITHDRAWN: "Geri çekildi",
  PROGRAMMER: "Yazılımcı", DESIGNER: "Tasarımcı", EXPENSE: "Gider", INCOME: "Gelir",
};
const num = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
const stamp = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" });

type Row = [label: string, value: number | string];

/** Etkinlik raporu (A4 PDF): panelle aynı verileri kullanır; yetkiyi eventDashboard kontrol eder. Kişisel veri içermez. */
export async function eventReportPdf(p: Principal | null, eventId: string, filter?: unknown) {
  const d = await eventDashboard(p, eventId, filter);
  const event = await db.event.findUniqueOrThrow({ where: { id: eventId }, select: { name: true, year: true, location: true } });
  const entries = (o: Record<string, number>): Row[] => Object.entries(o).map(([k, v]) => [TR[k] ?? k, v]);
  const only = d.filter.labels.length ? ` · yalnızca ${d.filter.labels.join(", ")}` : "";
  const sections: { title: string; rows: Row[]; bars?: boolean }[] = [
    { title: "Özet", rows: [
      ["Başvuru", d.applications.total], ["Kontenjan", `${d.applications.quotas.programmer} yazılımcı, ${d.applications.quotas.designer} tasarımcı`], ["Tekrar başvuran", d.applications.repeatApplicants],
      ["Takım", d.jam.teams], ["Kesin teslim", d.jam.finalized], ["Yayınlanan oyun", d.jam.published], ["Jüri değerlendirmesi", `${d.jury.submitted} / ${d.jury.expected}`],
    ] },
    { title: "Başvuru durumu", rows: entries(d.applications.byStatus), bars: true },
    { title: "Kategori", rows: entries(d.applications.byCategory), bars: true },
    { title: "Sınıf", rows: entries(d.applications.byGrade).map(([k, v]) => [`${k}. sınıf`, v]), bars: true },
    { title: "Fakülte", rows: entries(d.applications.byFaculty), bars: true },
    { title: "Bölüm", rows: entries(d.applications.byDepartment), bars: true },
    { title: "Eğitim", rows: [["Oturum", d.training.sessions], ["Planlanan saat", d.training.plannedHours], ["Gerçekleşen saat", d.training.actualHours], ["Ortalama devam", `%${num.format(d.training.averageAttendancePercent)}`], ["Toplam hakediş", `${num.format(d.training.payoutTotal)} TL`]] },
    { title: "Bütçe", rows: entries(d.budget).map(([k, v]) => [k, `${num.format(Number(v))} TL`]) },
  ];

  const [regular, bold] = await loadFonts();
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [f, fb] = await Promise.all([doc.embedFont(regular, { subset: true }), doc.embedFont(bold, { subset: true })]);
  const ink = rgb(0.1, 0.1, 0.15), soft = rgb(0.42, 0.42, 0.5), accent = rgb(0.486, 0.227, 0.929);
  let page = doc.addPage([595, 842]);
  let y = 790;
  const need = (h: number) => { if (y - h < 60) { page = doc.addPage([595, 842]); y = 790; } };
  const title = `${event.name} · etkinlik raporu`;
  page.drawText(title, { x: 50, y, size: fitSize(title, fb, 20, 495), font: fb, color: ink });
  y -= 20;
  page.drawText([String(event.year), event.location, `Oluşturulma: ${stamp.format(new Date())}`].filter(Boolean).join(" · "), { x: 50, y, size: 9, font: f, color: soft });
  y -= 30;
  if (only) { const note = `Başvuru sayıları filtreli${only}`; page.drawText(note, { x: 50, y: y + 14, size: fitSize(note, f, 9, 495), font: f, color: accent }); }
  for (const s of sections) {
    if (!s.rows.length) continue;
    need(24 + Math.min(s.rows.length, 4) * 17);
    page.drawText(s.title, { x: 50, y, size: 13, font: fb, color: accent });
    y -= 19;
    const max = Math.max(1, ...s.rows.map(([, v]) => (typeof v === "number" ? v : 0)));
    for (const [label, value] of s.rows) {
      need(17);
      page.drawText(label, { x: 50, y, size: fitSize(label, f, 10, 195), font: f, color: ink });
      const text = typeof value === "number" ? num.format(value) : value;
      if (s.bars && typeof value === "number") {
        const width = Math.max(2, (value / max) * 230);
        page.drawRectangle({ x: 255, y: y - 1, width, height: 9, color: accent });
        page.drawText(text, { x: 261 + width, y, size: 10, font: f, color: ink });
      } else page.drawText(text, { x: 255, y, size: 10, font: fb, color: ink });
      y -= 17;
    }
    y -= 12;
  }
  const pages = doc.getPages();
  pages.forEach((pg, i) => pg.drawText(`Balıkesir Üniversitesi · Oyun Geliştirme Kampı ve Game Jam · ${i + 1}/${pages.length}`, { x: 50, y: 32, size: 8, font: f, color: soft }));
  doc.setTitle(title);
  return Buffer.from(await doc.save());
}
