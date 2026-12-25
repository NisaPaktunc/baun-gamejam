"use client";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import type { ActionState } from "@/lib/action";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;

const MAX_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? 100);

/**
 * Form gönderimi. React, `action` ile gönderilen formu sonuç ne olursa olsun sıfırlar; doğrulama hatasında
 * kullanıcının yazdıkları kaybolmasın diye gönderim burada yapılır. Sunucunun kabul etmeyeceği büyüklükteki
 * dosyalar da gönderilmeden önce anlaşılır bir mesajla geri çevrilir.
 */
export function useFormAction(action: Act) {
  const [state, dispatch, pending] = useActionState(action, null);
  const [tooBig, setTooBig] = useState(false);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    const bytes = [...fd.values()].reduce((n, v) => n + (v instanceof File ? v.size : 0), 0);
    setTooBig(bytes > MAX_MB * 1024 * 1024);
    if (bytes <= MAX_MB * 1024 * 1024) startTransition(() => dispatch(fd));
  };
  const shown: ActionState = tooBig ? { error: `Dosya çok büyük: bu sunucuya tek seferde en fazla ${MAX_MB} MB yüklenebilir.` } : state;
  return { state: shown, pending, formProps: { action: dispatch, onSubmit } };
}
