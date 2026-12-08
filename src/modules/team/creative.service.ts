import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, hasRole, requireAuth, type Principal } from "@/lib/authz";
import { parseSettings } from "@/modules/event/event.service";

const inputSchema = z.object({
  eventId: z.string().cuid(),
  inputs: z.array(z.object({ kind: z.enum(["concept", "color", "sentence"]), index: z.number().int().min(0).max(9), value: z.string().trim().min(1).max(300) })).max(30),
});

async function deadline(eventId: string) {
  const jam = await db.eventPhase.findUnique({ where: { eventId_type: { eventId, type: "JAM" } } });
  return jam?.startsAt ?? null;
}

/** Yaratıcı girdiler: tür ve sayıları etkinlik ayarından; Jam başlangıcına kadar düzenlenebilir. */
export async function saveCreativeInputs(p: Principal | null, input: unknown) {
  requireAuth(p);
  const d = inputSchema.parse(input);
  if (!hasRole(p, "PARTICIPANT", d.eventId)) throw new AppError("FORBIDDEN", "Yalnızca katılımcılar girdi ekleyebilir.");
  const dl = await deadline(d.eventId);
  if (dl && new Date() >= dl) throw new AppError("CONFLICT", "Yaratıcı girdi süresi doldu.");
  const settings = parseSettings((await db.event.findUniqueOrThrow({ where: { id: d.eventId } })).settings);
  for (const i of d.inputs) {
    const rule = settings.creativeInputs.find((r) => r.kind === i.kind);
    if (!rule || i.index >= rule.count) throw new AppError("VALIDATION", "Bu girdi türü/sayısı bu etkinlikte tanımlı değil.");
    if (i.kind === "color" && !/^#[0-9a-fA-F]{6}$/.test(i.value)) throw new AppError("VALIDATION", "Renk #RRGGBB biçiminde olmalı.");
  }
  await db.$transaction(
    d.inputs.map((i) =>
      db.creativeInput.upsert({
        where: { eventId_userId_kind_index: { eventId: d.eventId, userId: p.id, kind: i.kind, index: i.index } },
        create: { eventId: d.eventId, userId: p.id, ...i },
        update: { value: i.value },
      }),
    ),
  );
}

/**
 * Görünürlük: kişi kendi girdisini her zaman görür; takımlar kurulduktan sonra yalnızca takım arkadaşları görür.
 * Organizatör eksik takibi için görebilir. Diğer herkese kapalı.
 */
export async function getCreativeInputs(p: Principal | null, eventId: string, userId: string) {
  requireAuth(p);
  if (userId !== p.id && !can(p, "team.manage", eventId)) {
    const mine = await db.teamMember.findUnique({ where: { eventId_userId: { eventId, userId: p.id } } });
    const theirs = await db.teamMember.findUnique({ where: { eventId_userId: { eventId, userId } } });
    if (!mine || !theirs || mine.teamId !== theirs.teamId) throw new AppError("FORBIDDEN", "Bu girdileri göremezsiniz.");
  }
  return db.creativeInput.findMany({ where: { eventId, userId }, orderBy: [{ kind: "asc" }, { index: "asc" }], select: { kind: true, index: true, value: true } });
}

/** Eksik girdi takibi: beklenen sayıdan az girdisi olan katılımcılar. */
export async function missingCreativeInputs(p: Principal | null, eventId: string) {
  if (!can(p, "team.manage", eventId)) throw new AppError("FORBIDDEN", "Yetkiniz yok.");
  const settings = parseSettings((await db.event.findUniqueOrThrow({ where: { id: eventId } })).settings);
  const expected = settings.creativeInputs.reduce((s, r) => s + r.count, 0);
  const parts = await db.roleAssignment.findMany({ where: { eventId, role: "PARTICIPANT" }, select: { userId: true } });
  const counts = await db.creativeInput.groupBy({ by: ["userId"], where: { eventId }, _count: true });
  const m = new Map(counts.map((c) => [c.userId, c._count]));
  return parts.filter((x) => (m.get(x.userId) ?? 0) < expected).map((x) => ({ userId: x.userId, count: m.get(x.userId) ?? 0, expected }));
}
