import { redirect } from "next/navigation";

/** Açık kayıt yok: ziyaretçi doğrudan başvurur, hesap yalnızca kabul edilince etkinleşir. */
export default function Page() {
  redirect("/basvuru");
}
