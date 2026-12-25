"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { str } from "@/lib/form";
import { addDepartment, addFaculty, removeDepartment, removeFaculty } from "@/modules/faculty/faculty.service";

const act = (fn: (fd: FormData) => Promise<unknown>) => async (_: ActionState, fd: FormData) => {
  const r = await runAction(async () => { await fn(fd); });
  revalidatePath("/panel/fakulteler");
  return r;
};
const id = z.string().cuid();

export const addFacultyAction = act(async (fd) => addFaculty(await getPrincipal(), { name: str(fd, "name") }));
export const addDepartmentAction = act(async (fd) => addDepartment(await getPrincipal(), { facultyId: str(fd, "facultyId"), name: str(fd, "name") }));
export const removeDepartmentAction = act(async (fd) => removeDepartment(await getPrincipal(), id.parse(str(fd, "id"))));
export const removeFacultyAction = act(async (fd) => removeFaculty(await getPrincipal(), id.parse(str(fd, "id"))));
