"use server";
import { revalidatePath } from "next/cache";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { num, str, trDate } from "@/lib/form";
import { addBudgetEntry, addMeal, addOrganizerTask, removeBudgetEntry, setOrganizerTaskStatus, upsertInventory } from "@/modules/budget/budget.service";

const act = (fn: (fd: FormData) => Promise<unknown>) => async (_: ActionState, fd: FormData) => {
  const r = await runAction(async () => { await fn(fd); });
  revalidatePath("/panel/yonetim", "layout");
  return r;
};

export const entryAction = act(async (fd) => addBudgetEntry(await getPrincipal(), {
  eventId: str(fd, "eventId"), type: str(fd, "type"), category: str(fd, "category"), amount: num(fd, "amount"), date: trDate(str(fd, "date")), note: str(fd, "note"), sponsorId: str(fd, "sponsorId"),
}));
export const removeEntryAction = act(async (fd) => removeBudgetEntry(await getPrincipal(), str(fd, "eventId") ?? "", str(fd, "id") ?? ""));
export const inventoryAction = act(async (fd) => upsertInventory(await getPrincipal(), {
  eventId: str(fd, "eventId"), name: str(fd, "name"), quantity: num(fd, "quantity"), assignedTeamId: str(fd, "assignedTeamId") ?? null, location: str(fd, "location"),
}, str(fd, "itemId")));
export const mealAction = act(async (fd) => addMeal(await getPrincipal(), { eventId: str(fd, "eventId"), date: trDate(str(fd, "date")), meal: str(fd, "meal"), headcount: num(fd, "headcount"), note: str(fd, "note") }));
export const taskAction = act(async (fd) => addOrganizerTask(await getPrincipal(), { eventId: str(fd, "eventId"), title: str(fd, "title"), assigneeId: str(fd, "assigneeId"), dueAt: trDate(str(fd, "dueAt")) }));
export const taskStatusAction = act(async (fd) => {
  const st = str(fd, "status");
  if (st !== "TODO" && st !== "IN_PROGRESS" && st !== "DONE") throw new Error("status");
  return setOrganizerTaskStatus(await getPrincipal(), str(fd, "eventId") ?? "", str(fd, "id") ?? "", st);
});
