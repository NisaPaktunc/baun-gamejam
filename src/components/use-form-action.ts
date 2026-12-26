"use client";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import type { ActionState } from "@/lib/action";
import { uploadLargeFiles } from "./chunked-upload";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;

const MAX_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? 100);

/**
 * Form gönderimi. React, `action` ile gönderilen formu sonuç ne olursa olsun sıfırlar; doğrulama hatasında
 * kullanıcının yazdıkları kaybolmasın diye gönderim burada yapılır. Tek isteğe sığmayan dosyalar önce
 * parçalar hâlinde yüklenir (`progress`); sınırı aşan dosya gönderilmeden anlaşılır bir mesajla geri çevrilir.
 */
export function useFormAction(action: Act) {
  const [state, dispatch, pending] = useActionState(action, null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    if (progress !== null) return;
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    const tooBig = [...fd.values()].some((v) => v instanceof File && v.size > MAX_MB * 1024 * 1024);
    setUploadError(tooBig ? `Dosya çok büyük: bir dosya en fazla ${MAX_MB} MB olabilir.` : null);
    if (tooBig) return;
    try {
      const ready = await uploadLargeFiles(fd, setProgress);
      startTransition(() => dispatch(ready));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Dosya yüklenemedi.");
    } finally {
      setProgress(null);
    }
  };
  const shown: ActionState = uploadError ? { error: uploadError } : state;
  return { state: shown, pending: pending || progress !== null, progress, formProps: { action: dispatch, onSubmit } };
}
