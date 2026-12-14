import { expect, test, type Page } from "@playwright/test";

const PW = () => process.env.SEED_DEMO_PASSWORD ?? "E2eDemoSifre123!";

async function login(page: Page, email: string) {
  await page.goto("/giris");
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", PW());
  await Promise.all([page.waitForURL(/\/panel/, { waitUntil: "commit" }), page.click("button[type=submit]")]);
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
  await applicant.getByRole("button", { name: /Başvuruyu (gönder|güncelle)/ }).click();
  await applicant.waitForURL(/basvurularim/);
  await expect(applicant.getByRole("link", { name: "BAÜN Game Jam 2027" })).toBeVisible();
  await expect(applicant.getByText("Gönderildi").first()).toBeVisible();

  const org = await (await browser.newContext()).newPage();
  await login(org, "demo-organizator@balikesir.edu.tr");
  await org.goto("/panel/yonetim/game-jam-2027/basvurular?q=E2E+Deneme");
  const item = org.locator("li", { hasText: "E2E Deneme Öğrenci" }).first();
  await item.getByText("E2E Deneme Öğrenci").click();
  await item.locator("[name=decision]").selectOption("ACCEPTED");
  await item.locator("[name=reason]").fill("Uçtan uca test kabulü");
  await item.getByRole("button", { name: "Kararı kaydet" }).click();
  await expect(org.getByText("Kaydedildi.")).toBeVisible();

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
  const card = jury.locator("li", { hasText: "Yankı Labirenti" }).first();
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

test("QR yoklama uçtan uca: eğitmen kod üretir, katılımcı girişten sonra yoklamaya döner, ikinci okutma reddedilir", async ({ browser }) => {
  const inst = await (await browser.newContext()).newPage();
  await login(inst, "demo-egitmen@balikesir.edu.tr");
  await inst.goto("/panel/egitim");
  await inst.getByRole("link", { name: /Jam mentor oturumu/ }).click();
  await inst.getByRole("button", { name: /QR yoklamayı başlat/ }).click();
  await inst.getByText("Kamerasız test").click();
  const url = new URL(await inst.getByLabel("Yoklama bağlantısı").inputValue());

  const student = await (await browser.newContext()).newPage();
  await student.goto(url.pathname + url.search);
  await student.waitForURL(/\/giris\?sonra=/);
  await student.fill("input[name=email]", "demo-ogr01@ogr.balikesir.edu.tr");
  await student.fill("input[name=password]", PW());
  await Promise.all([student.waitForURL(/\/yoklama\?kod=/, { waitUntil: "commit" }), student.click("button[type=submit]")]);
  await student.getByRole("button", { name: /Buradayım/ }).click();
  await expect(student.getByRole("status")).toContainText("Yoklaman alındı");
  await student.goto(url.pathname + url.search);
  await student.getByRole("button", { name: /Buradayım/ }).click();
  await expect(student.getByText(/zaten alındı/)).toBeVisible();
});

test("organizatör: tema sürümü, oyun yayını ve medya moderasyonu ekranları çalışır", async ({ page }) => {
  await login(page, "demo-organizator@balikesir.edu.tr");
  await expect(page.getByText("Görevli üssü")).toBeVisible();
  await page.goto("/panel/yonetim/game-jam-2026/ayarlar");
  await page.getByRole("button", { name: "Yeni tema sürümü oluştur" }).click();
  await expect(page.getByText("v3")).toBeVisible();
  await page.goto("/panel/yonetim/game-jam-2026/sonuclar");
  const row = page.locator("tr", { hasText: "Eko Kule" });
  await row.getByRole("button", { name: "Onayla ve yayınla" }).click();
  await expect(row.getByText("Yayında")).toBeVisible();
  await page.goto("/panel/yonetim/game-jam-2026/medya");
  await expect(page.getByText("2 şikâyet")).toBeVisible();
  await page.goto("/panel/yonetim/game-jam-2026/hakedis");
  await page.getByRole("button", { name: "Süreyi onayla" }).first().click();
  await expect(page.getByText("Tüm oturumların süresi onaylandı.")).toBeVisible();
});

test("katılımcı: kamp sayfasında soru sorar, galeride yorum yapar", async ({ page }) => {
  await login(page, "demo-katilimci@ogr.balikesir.edu.tr");
  await page.goto("/panel/kamp");
  const card = page.locator("article", { hasText: "Godot ile 2D oyun" });
  await card.getByText(/Soru-cevap/).click();
  await card.getByLabel("Soru").fill("Sahne geçişlerini nasıl yönetelim?");
  await card.getByRole("button", { name: "Sor" }).click();
  await expect(card.getByText("Sahne geçişlerini nasıl yönetelim?")).toBeVisible();
  await page.goto("/galeri?etkinlik=game-jam-2026");
  const post = page.locator("article", { hasText: "Ekipman masası" });
  await post.getByLabel("Yorum").fill("Harika kare!");
  await post.getByRole("button", { name: "Gönder" }).click();
  await expect(post.getByText("Harika kare!")).toBeVisible();
});
