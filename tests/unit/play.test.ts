import { describe, expect, it } from "vitest";
import { safeEntryPath, SANDBOX_HEADERS, signPlayToken, verifyPlayToken } from "@/modules/play/play";
import { newSerial } from "@/modules/certificate/certificate.service";

describe("HTML5 oyun izolasyonu (kabul testi 23)", () => {
  it("imzalı bağlantı doğrulanır; değiştirilmiş veya süresi geçmiş bağlantı reddedilir", () => {
    const t = signPlayToken("ver123");
    expect(verifyPlayToken(t)).toBe("ver123");
    expect(verifyPlayToken(t.replace("ver123", "ver999"))).toBeNull();
    expect(verifyPlayToken(t, Date.now() + 3 * 3600_000)).toBeNull();
  });
  it("yol geçişi ve izinsiz uzantılar reddedilir", () => {
    expect(safeEntryPath(["..", "etc", "passwd"])).toBeNull();
    expect(safeEntryPath(["%2e%2e", "x.js"])).toBeNull();
    expect(safeEntryPath(["server.php"])).toBeNull();
    expect(safeEntryPath(["build", "game.wasm"])).toMatchObject({ mime: "application/wasm" });
  });
  it("yanıtlar opak kökenli sandbox'ta çalışır (allow-same-origin yok)", () => {
    expect(SANDBOX_HEADERS["Content-Security-Policy"]).toMatch(/^sandbox allow-scripts/);
    expect(SANDBOX_HEADERS["Content-Security-Policy"]).not.toContain("allow-same-origin");
  });
});

describe("belge seri numarası", () => {
  it("biçimli ve benzersiz", () => {
    const s = new Set(Array.from({ length: 500 }, newSerial));
    expect(s.size).toBe(500);
    expect([...s][0]).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });
});
