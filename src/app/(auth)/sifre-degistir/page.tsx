import { Suspense } from "react";
import { AuthCard } from "@/components/form";
import { requireUserPage } from "@/lib/auth/current";
import { ChangePasswordForm } from "./form";

export const metadata = { title: "Şifre değiştir" };

async function Guard() {
  await requireUserPage({ allowMustChange: true });
  return <ChangePasswordForm />;
}

export default function Page() {
  return (
    <AuthCard title="Şifre değiştir">
      <Suspense><Guard /></Suspense>
    </AuthCard>
  );
}
