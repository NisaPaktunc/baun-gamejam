"use client";
import { ActionForm, Field, Submit } from "@/components/form";
import { resetAction } from "@/app/(auth)/actions";

export function TokenPasswordForm({ token, type }: { token: string; type: "PASSWORD_RESET" | "ACTIVATION" }) {
  return (
    <ActionForm action={resetAction}>
      {(s) => (
        <>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="type" value={type} />
          <Field name="password" label="Yeni şifre" type="password" autoComplete="new-password" state={s} />
          <Submit>Şifreyi kaydet</Submit>
        </>
      )}
    </ActionForm>
  );
}
