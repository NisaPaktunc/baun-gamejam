import { expect, test, type Page } from "@playwright/test";

const PW = () => process.env.SEED_DEMO_PASSWORD ?? "E2eDemoSifre123!";

async function login(page: Page, email: string) {
  await page.goto("/giris");
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", PW());
  await Promise.all([page.waitForURL(/\/panel/), page.click("button[type=submit]")]);
}

/** Etkin olmayan, zararsız içerikli küçük bir PDF (dosya imzası kontrolünden geçer). */
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<< /Type /Catalog >>endobj\ntrailer<< /Root 1 0 R >>\n%%EOF\n");


test("ziyaretçi: etkinlik, galeri ve belge doğrulama", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Etkinlikleri keşfet/ }).click();
  await page.getByRole("link", { name: /BAÜN Game Jam 2027/ }).click();
  await expect(page.getByRole("link", { name: /Hemen başvur/ })).toBeVisible();
  await page.goto("/oyunlar");
  await expect(page.getByRole("heading", { name: /Jam'de doğan oyunlar/ })).toBeVisible();
  await page.goto("/belge-dogrula/YOK-123");
  await expect(page.getByText("Belge bulunamadı.")).toBeVisible();
});

test("ziyaretçi: girişsiz başvuru ana sayfadan tamamlanır", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("BAŞVURULAR AÇIK")).toBeVisible();
  await page.getByRole("link", { name: /Hemen başvur/ }).click();
  await page.waitForURL(/\/etkinlik\/game-jam-2027\/basvuru$/);
  const tag = Date.now();
  await page.fill("input[name=email]", `e2e-misafir-${tag}@ogr.balikesir.edu.tr`);
  await page.fill("input[name=fullName]", "E2E Misafir");
  await page.fill("input[name=studentNo]", String(tag).slice(-10));
  await page.fill("input[name=phone]", "05551112233");
  await page.selectOption("select[name=departmentId]", { index: 1 });
  await page.selectOption("select[name=grade]", "2");
  await page.fill("input[name=gpa]", "3.10");
  await page.selectOption("select[name=role]", "DESIGNER_FLEX");
  await page.selectOption("select[name=skillLevel]", "INTERMEDIATE");
  await page.getByRole("button", { name: /Uzlaştırıcı/ }).click();
  await page.getByRole("button", { name: /Hayalperest/ }).click();
  await expect(page.getByText("İkinci yönüm")).toBeVisible();
  await page.check("input[name=teamFitConsent]");
  await page.setInputFiles("input[name=transcript]", { name: "transkript.pdf", mimeType: "application/pdf", buffer: PDF });
  await Promise.all([page.waitForURL(/basvuru\/alindi/), page.getByRole("button", { name: /Başvuruyu gönder/ }).click()]);
  await expect(page.getByRole("heading", { name: "Başvurun alındı!" })).toBeVisible();
});

test("başvuru → organizatör kabulü → katılım onayı", async ({ browser }) => {
  const applicant = await (await browser.newContext()).newPage();
  await login(applicant, "demo-basvuru@ogr.balikesir.edu.tr");
  await applicant.goto("/etkinlik/game-jam-2027/basvuru");
  await applicant.fill("[name=fullName]", "E2E Deneme Öğrenci");
  await applicant.fill("[name=studentNo]", "209900001");
  await applicant.fill("[name=phone]", "05551234567");
  await applicant.selectOption("[name=departmentId]", { index: 1 });
  await applicant.selectOption("[name=grade]", "2");
  await applicant.fill("[name=gpa]", "3.10");
  await applicant.selectOption("[name=role]", "PROGRAMMER");
  await applicant.selectOption("[name=skillLevel]", "ADVANCED");
  await applicant.setInputFiles("[name=transcript]", { name: "transkript.pdf", mimeType: "application/pdf", buffer: PDF });
  await applicant.getByRole("button", { name: /Başvuruyu gönder/ }).click();
  await applicant.waitForURL(/basvurularim/);
  await expect(applicant.getByRole("link", { name: "BAÜN Game Jam 2027" })).toBeVisible();
  await expect(applicant.getByText("Gönderildi")).toBeVisible();

  const org = await (await browser.newContext()).newPage();
  await login(org, "demo-organizator@balikesir.edu.tr");
  await org.goto("/panel/yonetim/game-jam-2027/basvurular?q=E2E");
  await org.getByText("E2E Deneme Öğrenci").click();
  await org.selectOption("[name=decision]", "ACCEPTED");
  await org.fill("[name=reason]", "Uçtan uca test kabulü");
  await org.getByRole("button", { name: "Kararı kaydet" }).click();
  await expect(org.getByRole("status")).toContainText("Kaydedildi");

  await applicant.reload();
  await expect(applicant.getByText("Kabul edildin!")).toBeVisible();
  await applicant.getByRole("button", { name: /Katılıyorum/ }).click();
  await expect(applicant.getByText("Onaylandı")).toBeVisible();
});

test("katılımcı: karakter yaratır, panelde ve takımda görür, görev ekler", async ({ page }) => {
  await login(page, "demo-katilimci@ogr.balikesir.edu.tr");
  await page.goto("/panel/karakter");
  await page.getByRole("tab", { name: "Karakter" }).click();
  await page.getByRole("button", { name: /Explorer/ }).click();
  await page.getByRole("tab", { name: "Saç" }).click();
  await expect(page.getByRole("button", { name: /Alev/ })).toBeDisabled(); // seviye kilidi
  await page.fill("input[placeholder='Örn. Piksel Usta']", "Test Kaşifi");
  await page.getByRole("button", { name: /Karakteri kaydet/ }).click();
  await page.waitForURL(/\/panel$/);
  await expect(page.getByText(/Selam, Test Kaşifi/)).toBeVisible();

  await page.goto("/panel/takim");
  await page.fill("input[name=title]", "E2E görevi");
  await page.getByRole("button", { name: "Görev ekle" }).click();
  await expect(page.getByText("E2E görevi")).toBeVisible();
});

test("eğitmen manuel yoklama alır; jüri taslak kaydeder", async ({ browser }) => {
  const inst = await (await browser.newContext()).newPage();
  await login(inst, "demo-egitmen@balikesir.edu.tr");
  await inst.goto("/panel/egitim");
  await inst.getByRole("link", { name: /Oyun tasarımına giriş/ }).click();
  await expect(inst.getByRole("heading", { name: "Oyun tasarımına giriş" })).toBeVisible();
  await inst.getByRole("button", { name: /QR yoklamayı başlat/ }).click();
  await expect(inst.getByRole("img", { name: "Yoklama QR kodu" })).toBeVisible();

  const jury = await (await browser.newContext()).newPage();
  await login(jury, "demo-juri@balikesir.edu.tr");
  await jury.goto("/panel/juri");
  const card = jury.locator("li", { hasText: "Yankı 1" }).first();
  for (const input of await card.locator("input[type=number]").all()) await input.fill("7");
  await card.getByRole("button", { name: "Taslak kaydet" }).click();
  await expect(card.getByRole("status")).toContainText("Taslak kaydedildi");
});

test("yetki: katılımcı yönetim ve kullanıcı ekranlarını göremez", async ({ page }) => {
  await login(page, "demo-katilimci@ogr.balikesir.edu.tr");
  await page.goto("/panel/yonetim/game-jam-2026");
  await expect(page.getByText(/bulunamadı|erişilemiyor/i).first()).toBeVisible();
  await page.goto("/panel/kullanicilar");
  await expect(page.getByText(/erişilemiyor/i)).toBeVisible();
  await expect(page.getByText("demo-admin@balikesir.edu.tr")).toHaveCount(0);
});
