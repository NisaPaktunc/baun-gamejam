import { ZodError } from "zod";

/** Merkezi hata tipi. İstemciye yalnızca `code` ve güvenli `message` gider. */
export class AppError extends Error {
  constructor(
    public readonly code:
      | "UNAUTHORIZED"
      | "FORBIDDEN"
      | "NOT_FOUND"
      | "VALIDATION"
      | "CONFLICT"
      | "RATE_LIMITED"
      | "INTERNAL",
    message: string,
    public readonly status = codeToStatus[code],
  ) {
    super(message);
  }
}

const codeToStatus: Record<AppError["code"], number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

export function toSafeError(err: unknown): { code: string; message: string; status: number } {
  if (err instanceof AppError) return { code: err.code, message: err.message, status: err.status };
  if (err instanceof ZodError) return { code: "VALIDATION", message: "Geçersiz istek.", status: codeToStatus.VALIDATION };
  return { code: "INTERNAL", message: "Beklenmeyen bir hata oluştu.", status: 500 };
}
