"use client";
import Link from "next/link";
import { ActionForm, AuthCard, Field, Submit } from "@/components/form";
import { registerAction } from "../actions";

export default function Page() {
  return (
    <AuthCard title="Hesap oluştur" footer={<Link href="/giris" className="underline">Zaten hesabım var</Link>}>
      <ActionForm action={registerAction} success="Kayıt alındı. E-posta adresinize gönderilen bağlantı ile hesabınızı doğrulayın.">
        {(s) => (
          <>
            <Field name="fullName" label="Ad Soyad" autoComplete="name" state={s} />
            <Field name="email" label="E-posta (üniversite e-postanız)" type="email" autoComplete="email" state={s} />
            <Field name="password" label="Şifre (en az 10 karakter, harf ve rakam)" type="password" autoComplete="new-password" state={s} />
            <Submit>Kayıt ol</Submit>
          </>
        )}
      </ActionForm>
    </AuthCard>
  );
}
