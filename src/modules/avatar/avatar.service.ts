import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireAuth, type Principal } from "@/lib/authz";
import { BASES, CATEGORIES, itemKey, type AvatarConfig } from "./avatar.catalog";
import { avatarSchema } from "./avatar.schema";

export interface Progress {
  xp: number;
  level: number;
  title: string;
  levelXp: number; // mevcut seviyenin başladığı XP
  nextXp: number | null; // sonraki seviye eşiği (son seviyede null)
  counts: { attendance: number; teams: number; games: number; certificates: number };
}

async function loadConfig() {
  const cfg = await db.progressionConfig.findUnique({ where: { id: 1 } });
  if (!cfg) throw new AppError("INTERNAL", "İlerleme ayarı bulunamadı.");
  return cfg;
}

/** Seviye: eşik dizisinde XP'nin geçtiği son indeks + 1. Saf fonksiyon (test edilir). */
export function levelFor(xp: number, thresholds: number[], titles: Record<string, string>) {
  let level = 1;
  for (let i = 0; i < thresholds.length; i++) if (xp >= thresholds[i]) level = i + 1;
  const titleKey = Object.keys(titles).map(Number).filter((k) => k <= level).sort((a, b) => b - a)[0];
  return { level, title: titles[String(titleKey)] ?? "", levelXp: thresholds[level - 1] ?? 0, nextXp: thresholds[level] ?? null };
}

/** XP gerçek etkinliklerden türetilir (istemci XP yazamaz): katılım, takım, teslim edilen oyun, geçerli sertifika. */
export async function computeProgress(userId: string): Promise<Progress> {
  const cfg = await loadConfig();
  const [attendance, teams, games, certificates] = await Promise.all([
    db.attendance.count({ where: { userId, status: { in: ["PRESENT", "LATE"] } } }),
    db.teamMember.count({ where: { userId } }),
    db.game.count({ where: { finalVersionId: { not: null }, team: { members: { some: { userId } } } } }),
    db.certificate.count({ where: { userId, revokedAt: null } }),
  ]);
  const xp = attendance * cfg.xpPerAttendance + teams * cfg.xpPerTeam + games * cfg.xpPerGame + certificates * cfg.xpPerCertificate;
  return { xp, ...levelFor(xp, cfg.levelThresholds, cfg.titles as Record<string, string>), counts: { attendance, teams, games, certificates } };
}

export async function getUnlocks() {
  const rows = await db.cosmeticUnlock.findMany();
  return Object.fromEntries(rows.map((r) => [r.itemKey, r.requiredLevel])) as Record<string, number>;
}

/** Oturumdaki kullanıcının avatarı, ilerlemesi ve kilit tablosu (stüdyo ve panel için). */
export async function getMyAvatarState(p: Principal | null) {
  requireAuth(p);
  const [avatar, progress, unlocks] = await Promise.all([
    db.avatar.findUnique({ where: { userId: p.id } }),
    computeProgress(p.id),
    getUnlocks(),
  ]);
  return { avatar, progress, unlocks };
}

/** Kullanıcı yalnızca kendi avatarını kaydeder; kilitli parça seçimi sunucuda reddedilir. */
export async function saveMyAvatar(p: Principal | null, input: unknown) {
  requireAuth(p);
  const data = avatarSchema.parse(input);
  const [{ level }, unlocks] = await Promise.all([computeProgress(p.id), getUnlocks()]);
  for (const cat of CATEGORIES) {
    const need = unlocks[itemKey(cat, data[cat])];
    if (need && need > level) throw new AppError("FORBIDDEN", `Bu parça seviye ${need} ile açılır.`);
  }
  return db.avatar.upsert({ where: { userId: p.id }, create: { userId: p.id, ...data }, update: data });
}

/** Avatarı olmayan kullanıcı için kimliğe göre sabit bir başlangıç karakteri (her yerde aynı görünür). */
export function fallbackAvatar(userId: string): AvatarConfig {
  const keys = Object.keys(BASES);
  let h = 0;
  for (const ch of userId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return BASES[keys[h % keys.length]].preset;
}

/** Takım, liderlik tablosu vb. için toplu avatar okuma (yalnızca görünüm alanları, kişisel veri yok). */
export async function avatarsFor(userIds: string[]): Promise<Record<string, AvatarConfig & { name?: string }>> {
  const rows = await db.avatar.findMany({ where: { userId: { in: userIds } } });
  const map = new Map(rows.map((r) => [r.userId, r]));
  return Object.fromEntries(userIds.map((id) => {
    const r = map.get(id);
    if (!r) return [id, fallbackAvatar(id)];
    const { userId: _u, updatedAt: _t, ...cfg } = r; // eslint-disable-line @typescript-eslint/no-unused-vars
    return [id, cfg];
  }));
}
