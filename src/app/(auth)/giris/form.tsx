"use client";
import { ActionForm, Field, Submit } from "@/components/form";
import { loginAction } from "../actions";

export function LoginForm() {
  return (
    <ActionForm action={loginAction}>
      {(s) => (
        <>
          <Field name="email" label="E-posta" type="email" autoComplete="email" state={s} />
          <Field name="password" label="Şifre" type="password" autoComplete="current-password" state={s} />
          <Submit>Giriş yap</Submit>
        </>
      )}
    </ActionForm>
  );
}
