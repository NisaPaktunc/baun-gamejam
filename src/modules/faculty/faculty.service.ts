import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { AppError } from "@/lib/errors";
import { authorize, type Principal } from "@/lib/authz";

const id = z.string().cuid();
const name = z.string().trim().min(2, "En az 2 karakter").max(120);

const unique = (e: unknown): never => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new AppError("CONFLICT", "Bu ad zaten kayıtlı.");
  throw e;
};

/** Fakülte/bölüm listesi başvuru formunda kullanılır; yalnızca sistem yöneticisi düzenler. */
export async function listFaculties(p: Principal | null) {
  authorize(p, "system.manage");
  return db.faculty.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, departments: { orderBy: { name: "asc" }, select: { id: true, name: true, _count: { select: { applications: true } } } } } });
}

export async function addFaculty(p: Principal | null, input: unknown) {
  authorize(p, "system.manage");
  const d = z.object({ name }).parse(input);
  const f = await db.faculty.create({ data: d }).catch(unique);
  await audit({ actorId: p.id, action: "faculty.add", entity: "Faculty", entityId: f.id });
}

export async function addDepartment(p: Principal | null, input: unknown) {
  authorize(p, "system.manage");
  const d = z.object({ facultyId: id, name }).parse(input);
  const r = await db.department.create({ data: d }).catch(unique);
  await audit({ actorId: p.id, action: "department.add", entity: "Department", entityId: r.id });
}

/** Başvurularda kullanılan bölüm silinmez: geçmiş kayıtlar korunur. */
export async function removeDepartment(p: Principal | null, departmentId: string) {
  authorize(p, "system.manage");
  await db.$transaction(async (tx) => {
    if (await tx.application.count({ where: { departmentId } })) throw new AppError("CONFLICT", "Bu bölümle yapılmış başvurular var; silinemez.");
    if (!(await tx.department.deleteMany({ where: { id: departmentId } })).count) throw new AppError("NOT_FOUND", "Bölüm bulunamadı.");
    await audit({ actorId: p.id, action: "department.remove", entity: "Department", entityId: departmentId }, tx);
  });
}

export async function removeFaculty(p: Principal | null, facultyId: string) {
  authorize(p, "system.manage");
  await db.$transaction(async (tx) => {
    if (await tx.department.count({ where: { facultyId } })) throw new AppError("CONFLICT", "Önce fakültenin bölümlerini silin.");
    if (!(await tx.faculty.deleteMany({ where: { id: facultyId } })).count) throw new AppError("NOT_FOUND", "Fakülte bulunamadı.");
    await audit({ actorId: p.id, action: "faculty.remove", entity: "Faculty", entityId: facultyId }, tx);
  });
}
