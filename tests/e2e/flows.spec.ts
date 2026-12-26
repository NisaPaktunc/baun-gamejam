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
/** Tek isteğe sığmayan (9,5 MB) transkript; parçalar hâlinde yüklenir. */
const BIG_PDF = Buffer.concat([Buffer.from("%PDF-1.4\n1 0 obj<< /Type /Catalog >>endobj\n2 0 obj<< /Length 9961472 >>\nstream\n"), Buffer.alloc(9_961_472, 65), Buffer.from("\nendstream endobj\ntrailer<< /Root 1 0 R >>\n%%EOF\n")]);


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
  await page.setInputFiles("input[name=transcript]", { name: "transkript.pdf", mimeType: "application/pdf", buffer: BIG_PDF });
  await Promise.all([page.waitForURL(/basvuru\/alindi/), page.getByRole("button", { name: /Başvuruyu gönder/ }).click()]);
  await expect(page.getByRole("heading", { name: "Başvurun alındı!" })).toBeVisible();
  // Hesap açmadan kendi başvurusunu görür ve düzeltir.
  await page.getByRole("link", { name: /Başvurumu gör/ }).click();
  await expect(page.getByText("Gönderildi")).toBeVisible();
  await page.fill("input[name=phone]", "05559998877");
  await page.getByRole("button", { name: /Başvuruyu güncelle/ }).click();
  await expect(page.getByText("Değişikliklerin kaydedildi.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: /Telefon/ })).toHaveValue("05559998877");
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
  await expect(page.getByText(/Test Kaşifi · Seviye/)).toBeVisible();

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
  await expect(page.getByRole("link", { name: /Etkinlikleri yönet/ })).toBeVisible();
  await page.goto("/panel/yonetim/game-jam-2026/ayarlar");
  await page.getByRole("link", { name: "Görünüm" }).click();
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

test("ziyaretçi: HTML5 oyun sandbox içinde gerçekten çalışır", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("/oyun/ornek-oyun-2026-0");
  const canvas = page.frameLocator("iframe").locator("canvas");
  await expect(canvas).toBeVisible();
  const pixel = () => canvas.evaluate((c) => [...(c as HTMLCanvasElement).getContext("2d")!.getImageData(320, 325, 1, 1).data].join());
  await expect.poll(pixel).toBe("196,245,66,255"); // oyuncu çizildi: betik yüklendi ve döngü dönüyor
  await expect(page.getByText("Oynanış programlama")).toBeVisible();
  expect(errors).toEqual([]);
});

test("başvuru: doğrulama hatasında yazılanlar kaybolmaz", async ({ page }) => {
  await page.goto("/etkinlik/game-jam-2027/basvuru");
  await page.fill("input[name=fullName]", "Kaybolmayan Ad");
  await page.selectOption("select[name=grade]", "3");
  await page.getByRole("button", { name: /Başvuruyu gönder/ }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page.locator("input[name=fullName]")).toHaveValue("Kaybolmayan Ad");
  await expect(page.locator("select[name=grade]")).toHaveValue("3");
});

test("organizatör: ekip daveti, oturum düzenleme, e-posta şablonu ve PDF rapor", async ({ page }) => {
  await login(page, "demo-organizator@balikesir.edu.tr");
  await page.goto("/panel/yonetim/game-jam-2026/egitim-juri");
  await page.getByLabel("Ekip üyesinin adı").fill("Davetli Jüri Üyesi");
  await page.getByLabel("Ekip üyesinin e-postası").fill(`e2e-juri-${Date.now()}@example.com`);
  await page.getByLabel("Görev", { exact: true }).selectOption("JURY");
  await page.getByRole("button", { name: "Ekibe ekle" }).click();
  await expect(page.getByRole("cell", { name: /Davetli Jüri Üyesi/ }).first()).toBeVisible();

  const session = page.locator("li", { hasText: "Jam mentor oturumu" });
  await session.getByText("Düzenle").click();
  await session.getByLabel("Yer").fill("Lab 5");
  await session.getByRole("button", { name: "Oturumu güncelle" }).click();
  await expect(session.getByText(/· Lab 5 ·/)).toBeVisible();

  await page.goto("/panel/yonetim/game-jam-2026/duyurular");
  await expect(page.getByText(/SMTP_URL/)).toBeVisible();
  const tpl = page.locator("li", { hasText: "Başvuru reddedildi" });
  await tpl.locator("summary").click();
  await tpl.getByLabel("Konu").fill("{{event}} başvuru sonucun");
  await tpl.getByRole("button", { name: "Şablonu kaydet" }).click();
  await expect(tpl.getByText("Özelleştirildi")).toBeVisible();

  await page.goto("/panel/yonetim/game-jam-2026");
  await expect(page.getByRole("heading", { name: "Fakülte" })).toBeVisible();
  await page.getByText("Raporları indir").click();
  const href = await page.getByRole("link", { name: "Rapor PDF" }).getAttribute("href");
  const res = await page.request.get(href!);
  expect(res.headers()["content-type"]).toBe("application/pdf");
  expect((await res.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("yönetici: fakülte ve bölüm ekler", async ({ page }) => {
  await login(page, "demo-admin@balikesir.edu.tr");
  await page.goto("/panel/fakulteler");
  const name = `E2E Fakültesi ${Date.now()}`;
  await page.getByLabel("Fakülte adı").fill(name);
  await page.getByRole("button", { name: "Fakülte ekle" }).click();
  await page.getByLabel(`${name} için yeni bölüm`).fill("Oyun Tasarımı");
  await page.locator("section", { hasText: name }).last().getByRole("button", { name: "Bölüm ekle" }).click();
  await expect(page.locator("section", { hasText: name }).last().getByText("Oyun Tasarımı", { exact: true })).toBeVisible();
});

test("telefon: katılımcının menüsü ekrana sığar, Diğer'den her yere ulaşılır", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await login(page, "demo-katilimci@ogr.balikesir.edu.tr");
  const nav = page.getByRole("navigation", { name: "Ana menü" });
  await expect(nav.getByRole("link", { name: /Bildirimler/ })).toContainText("okunmamış");
  for (const box of await nav.locator("> a:visible, > details").all()) {
    const b = (await box.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(390);
  }
  await nav.locator("summary").click();
  await expect(nav.getByRole("button", { name: /Çıkış yap/ })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(nav.getByRole("button", { name: /Çıkış yap/ })).toBeHidden();
  await nav.locator("summary").click();
  await nav.getByRole("link", { name: "Belgelerim" }).click();
  await expect(page.getByRole("heading", { name: "Belgelerim" })).toBeVisible();
  await expect(nav.getByRole("button", { name: /Çıkış yap/ })).toBeHidden();
});

test("organizatör: kapalı ayar bölümündeki hatalı alan açılır, düzeltilince kaydedilir", async ({ page }) => {
  await login(page, "demo-organizator@balikesir.edu.tr");
  await page.goto("/panel/yonetim/game-jam-2026/ayarlar?bolum=kurallar");
  const rate = page.locator("[name='attendance.minRatePercent']");
  await page.getByText("Yoklama", { exact: true }).click();
  await rate.fill("");
  await page.getByText("Yoklama", { exact: true }).click();
  await expect(rate).toBeHidden();
  await page.getByRole("button", { name: "Ayarları kaydet" }).click();
  await expect(rate).toBeVisible();
  await rate.fill("70");
  await page.getByRole("button", { name: "Ayarları kaydet" }).click();
  await expect(page.getByText("Kaydedildi.")).toBeVisible();
});

test("rapor filtresi, çalışma alanı, tema yazı tipi ve yönetici işlem kaydı", async ({ browser }) => {
  const org = await (await browser.newContext()).newPage();
  await login(org, "demo-organizator@balikesir.edu.tr");
  await org.goto("/panel/yonetim/game-jam-2026");
  await org.selectOption("select[name=kategori]", "DESIGNER");
  await org.getByRole("button", { name: "Filtrele" }).click();
  await expect(org.getByText(/Tasarımcı filtresi:/)).toBeVisible();
  await org.getByText("Raporları indir").click();
  await expect(org.getByRole("link", { name: "Rapor PDF" })).toHaveAttribute("href", /kategori=DESIGNER/);

  await org.goto("/panel/yonetim/game-jam-2026/takimlar");
  const spaces = org.getByLabel("Çalışma alanı");
  for (let i = 0; i < (await spaces.count()); i++) {
    await spaces.nth(i).fill(`Salon ${i + 1}`);
    await org.locator("form", { has: org.locator("input[name=workspace]") }).nth(i).getByRole("button", { name: "Kaydet" }).click();
    await expect.poll(async () => { await org.reload(); return spaces.nth(i).inputValue(); }).toBe(`Salon ${i + 1}`);
  }
  const stu = await (await browser.newContext()).newPage();
  await login(stu, "demo-katilimci@ogr.balikesir.edu.tr");
  await stu.goto("/panel/takim");
  await expect(stu.getByText(/Çalışma alanı: Salon \d/)).toBeVisible();

  await org.goto("/panel/yonetim/game-jam-2026/ayarlar?bolum=gorunum");
  await org.selectOption("select[name=fontFamily]", "Merriweather");
  await org.check("input[name=activate]");
  await org.getByRole("button", { name: "Yeni tema sürümü oluştur" }).click();
  await expect.poll(async () => { await stu.goto("/etkinlik/game-jam-2026"); return stu.locator("h1").evaluate((e) => getComputedStyle(e).fontFamily); }).toMatch(/Merriweather/);
  expect(await stu.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => /Merriweather/.test(f.family) && f.status === "loaded"); })).toBe(true);

  const admin = await (await browser.newContext()).newPage();
  await login(admin, "demo-admin@balikesir.edu.tr");
  await admin.goto("/panel/denetim?tur=hesap");
  await expect(admin.getByText("auth.login").first()).toBeVisible();
  await org.goto("/panel/denetim");
  await expect(org.getByText("auth.login")).toHaveCount(0);
});
