import { describe, expect, it } from "vitest";
import { computeScore } from "@/modules/application/application.service";
import { render } from "@/modules/notify/templates";
import { hasDangerousPdfContent, sanitizeFileName, sniffMime } from "@/modules/files/file-policy";
import { fetchGithubSnapshot } from "@/modules/application/github";

const crit = [{ id: "a", weight: 2, maxScore: 10 }, { id: "b", weight: 1, maxScore: 5 }];
const noBonus = { grade: 1, priorityGrades: [2, 3], gradeBonus: 10, previouslyRejected: false, rejectedBonus: 5 };

describe("computeScore", () => {
  it("ağırlıklı ortalamayı 0-100 ölçeğinde hesaplar, hakem ortalaması alır", () => {
    expect(computeScore(crit, [{ criterionId: "a", score: 10 }, { criterionId: "a", score: 5 }, { criterionId: "b", score: 5 }], noBonus)).toBe(83.33);
  });
  it("2-3. sınıf ve önceki ret önceliği eklenir", () => {
    expect(computeScore(crit, [], { ...noBonus, grade: 2, previouslyRejected: true })).toBe(15);
  });
});

describe("e-posta şablonu", () => {
  it("HTML çıktısında değerleri kaçışlar, konuya satır sonu enjekte edilemez", () => {
    const r = render({ subject: "Hi {{name}}", body: "<b>{{name}}</b>" }, { name: "<script>x</script>\r\nBcc: a@b" });
    expect(r.html).not.toContain("<script>");
    expect(r.subject).not.toMatch(/[\r\n]/);
  });
});

describe("dosya politikası", () => {
  it("içerik imzasına göre tür belirler; uzantıya güvenmez", () => {
    expect(sniffMime(Buffer.from("%PDF-1.7\n"))).toBe("application/pdf");
    expect(sniffMime(Buffer.from("MZ\x90\x00 exe"))).toBeNull();
  });
  it("JavaScript içeren PDF zararlı sayılır", () => {
    expect(hasDangerousPdfContent(Buffer.from("%PDF-1.4 /OpenAction << /JS (app.alert(1)) >>"))).toBe(true);
    expect(hasDangerousPdfContent(Buffer.from("%PDF-1.4 /Type /Page"))).toBe(false);
  });
  it("dosya adındaki yol karakterlerini temizler", () => {
    expect(sanitizeFileName("../../etc/passwd")).not.toContain("/");
  });
});

describe("GitHub kesintisi (kabul testi 21)", () => {
  it("API erişilemezse null döner, hata fırlatmaz", async () => {
    const failing = (async () => { throw new Error("ECONNRESET"); }) as unknown as typeof fetch;
    await expect(fetchGithubSnapshot("https://github.com/someone", failing)).resolves.toBeNull();
  });
});
