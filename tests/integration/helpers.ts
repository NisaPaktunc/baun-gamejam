import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export const uid = () => `t${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
export const PW = "GucluSifre123";

export async function makeUser(opts: { verified?: boolean; active?: boolean } = {}) {
  const tag = uid();
  return db.user.create({
    data: {
      email: `${tag}@ogr.balikesir.edu.tr`,
      fullName: "Sentetik Kullanıcı",
      passwordHash: await hashPassword(PW),
      emailVerifiedAt: opts.verified === false ? null : new Date(),
      isActive: opts.active ?? true,
    },
  });
}

export async function cleanupUsers(ids: string[]) {
  await db.user.deleteMany({ where: { id: { in: ids } } });
}
