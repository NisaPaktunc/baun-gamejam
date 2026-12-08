"use client";
import { ActionForm, Field, Submit } from "@/components/form";
import { changePasswordAction } from "../actions";

export function ChangePasswordForm() {
  return (
    <ActionForm action={changePasswordAction}>
      {(s) => (
        <>
          <Field name="currentPassword" label="Mevcut / geçici şifre" type="password" autoComplete="current-password" state={s} />
          <Field name="newPassword" label="Yeni şifre" type="password" autoComplete="new-password" state={s} />
          <Submit>Şifreyi değiştir</Submit>
        </>
      )}
    </ActionForm>
  );
}
