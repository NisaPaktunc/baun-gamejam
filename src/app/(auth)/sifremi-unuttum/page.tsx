"use client";
import Link from "next/link";
import { ActionForm, AuthCard, Field, Submit } from "@/components/form";
import { forgotAction } from "../actions";

export default function Page() {
  return (
    <AuthCard title="Şifremi unuttum" footer={<Link href="/giris" className="underline">Girişe dön</Link>}>
      <ActionForm action={forgotAction} success="Bu adres kayıtlıysa şifre sıfırlama bağlantısı gönderildi. Bağlantı 30 dakika geçerlidir.">
        {(s) => (
          <>
            <Field name="email" label="E-posta" type="email" autoComplete="email" state={s} />
            <Submit>Bağlantı gönder</Submit>
          </>
        )}
      </ActionForm>
    </AuthCard>
  );
}
