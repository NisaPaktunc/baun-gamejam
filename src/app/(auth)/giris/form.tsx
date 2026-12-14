"use client";
import { ActionForm, Field, Submit } from "@/components/form";
import { loginAction } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  return (
    <ActionForm action={loginAction}>
      {(s) => (
        <>
          {next && <input type="hidden" name="next" value={next} />}
          <Field name="email" label="E-posta" type="email" autoComplete="email" state={s} />
          <Field name="password" label="Şifre" type="password" autoComplete="current-password" state={s} />
          <Submit>Giriş yap</Submit>
        </>
      )}
    </ActionForm>
  );
}
