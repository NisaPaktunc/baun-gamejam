import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError, toSafeError } from "@/lib/errors";

describe("toSafeError", () => {
  it("AppError bilgisini korur", () => {
    expect(toSafeError(new AppError("FORBIDDEN", "Yetkiniz yok"))).toEqual({
      code: "FORBIDDEN",
      message: "Yetkiniz yok",
      status: 403,
    });
  });
  it("bilinmeyen hatanın ayrıntısını sızdırmaz", () => {
    const r = toSafeError(new Error("db password=secret"));
    expect(r.message).not.toContain("secret");
    expect(r.status).toBe(500);
  });
  it("doğrulama hatası sunucu hatası sayılmaz ve ayrıntı sızdırmaz", () => {
    const r = toSafeError(z.string().cuid().safeParse("x").error);
    expect(r).toEqual({ code: "VALIDATION", message: "Geçersiz istek.", status: 422 });
  });
});
