import { describe, expect, it } from "vitest";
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
});
