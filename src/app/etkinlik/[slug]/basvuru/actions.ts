"use server";
import { redirect } from "next/navigation";
import { runAction, type ActionState } from "@/lib/action";
import { getPrincipal } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { uploadFile } from "@/modules/files/files.service";
import { submitApplication, updateMyApplication } from "@/modules/application/application.service";

export async function applyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const r = await runAction(async () => {
    const p = await getPrincipal();
    const str = (k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : undefined);
    let transcriptFileId = str("existingTranscriptId");
    const file = fd.get("transcript");
    if (file instanceof File && file.size > 0) {
      const saved = await uploadFile(p, "transcript", { name: file.name, data: Buffer.from(await file.arrayBuffer()) });
      transcriptFileId = saved.id;
    }
    if (!transcriptFileId) throw new AppError("VALIDATION", "Transkript (PDF) yükleyin.");
    const extra = Object.fromEntries([...fd.entries()].filter(([k, v]) => k.startsWith("extra.") && typeof v === "string").map(([k, v]) => [k.slice(6), v as string]));
    const input = {
      eventId: str("eventId"), studentNo: str("studentNo"), fullName: str("fullName"), phone: str("phone"), departmentId: str("departmentId"),
      grade: str("grade"), gpa: str("gpa")?.replace(",", "."), category: str("category"), transcriptFileId,
      githubUrl: str("githubUrl"), portfolioUrl: str("portfolioUrl"), experience: str("experience"), technologies: str("technologies"), motivation: str("motivation"), extra,
    };
    const appId = str("applicationId");
    if (appId) await updateMyApplication(p, appId, input);
    else await submitApplication(p, input);
  });
  if (r?.ok) redirect("/panel/basvurularim?kaydedildi=1");
  return r;
}
