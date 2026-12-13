/**
 * Sentetik demo verisi (gerçek öğrenci verisi YOK). Tekrar çalıştırılabilir: önce demo kayıtlarını siler.
 * Kullanım: SEED_DEMO_PASSWORD="..." npm run db:seed
 * Etkinlikler: (1) başvurusu açık, (2) eğitim/yarışma aşamasında, (3) tamamlanmış ve arşivlenmiş.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Category, type Role } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/password";
import { defaultEventSettings } from "../src/modules/event/settings.schema";
import { newSerial } from "../src/modules/certificate/certificate.service";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const PW = process.env.SEED_DEMO_PASSWORD;
if (!PW || PW.length < 10) throw new Error("SEED_DEMO_PASSWORD (en az 10 karakter) tanımlayın.");

const DAY = 86400_000;
const now = Date.now();
const at = (days: number, hour = 10) => { const d = new Date(now + days * DAY); d.setHours(hour, 0, 0, 0); return d; };
const STUDENT = "ogr.balikesir.edu.tr";
const SLUGS = ["game-jam-2027", "game-jam-2026", "game-jam-2025"];

const FIRST = ["Ada", "Deniz", "Ege", "Defne", "Kerem", "Zeynep", "Mert", "Elif", "Can", "Ece", "Arda", "Ela", "Emir", "İpek", "Yiğit", "Nehir", "Berk", "Su", "Alp", "Duru", "Kaan", "Lara", "Onur", "Mira"];
const LAST = ["Yılmaz", "Kaya", "Demir", "Şahin", "Çelik", "Yıldız", "Aydın", "Öztürk", "Arslan", "Doğan", "Kılıç", "Aslan"];
const ARCH = ["adventurer", "techie", "creator", "rune", "nova", "explorer"];
const name = (i: number) => `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`;

async function main() {
  // Temizlik (yalnızca demo kayıtları)
  const old = await db.event.findMany({ where: { slug: { in: SLUGS } }, select: { id: true } });
  const ids = old.map((e) => e.id);
  await db.certificate.deleteMany({ where: { eventId: { in: ids } } });
  await db.payout.deleteMany({ where: { session: { eventId: { in: ids } } } });
  await db.game.deleteMany({ where: { eventId: { in: ids } } });
  await db.application.deleteMany({ where: { eventId: { in: ids } } });
  await db.event.deleteMany({ where: { id: { in: ids } } });
  await db.fileObject.deleteMany({ where: { owner: { email: { startsWith: "demo-" } } } });
  await db.user.deleteMany({ where: { email: { startsWith: "demo-" } } });

  const hash = await hashPassword(PW!);
  const user = (email: string, fullName: string) => db.user.create({ data: { email, fullName, passwordHash: hash, emailVerifiedAt: new Date() } });

  // Fakülte/bölüm listesi (yönetim panelinden düzenlenebilir)
  const faculties: Record<string, string[]> = {
    "Mühendislik Fakültesi": ["Bilgisayar Mühendisliği", "Elektrik-Elektronik Mühendisliği", "Endüstri Mühendisliği"],
    "Güzel Sanatlar Fakültesi": ["Grafik Tasarımı", "Resim"],
    "Fen-Edebiyat Fakültesi": ["Matematik", "Fizik"],
  };
  const depts: string[] = [];
  for (const [f, ds] of Object.entries(faculties)) {
    const fac = await db.faculty.upsert({ where: { name: f }, create: { name: f }, update: {} });
    for (const d of ds) depts.push((await db.department.upsert({ where: { facultyId_name: { facultyId: fac.id, name: d } }, create: { facultyId: fac.id, name: d }, update: {} })).id);
  }

  // Demo rol hesapları
  const admin = await user("demo-admin@balikesir.edu.tr", "Demo Sistem Yöneticisi");
  const org = await user("demo-organizator@balikesir.edu.tr", "Demo Organizatör");
  const inst = await user("demo-egitmen@balikesir.edu.tr", "Demo Eğitmen");
  const asst = await user("demo-yardimci@balikesir.edu.tr", "Demo Yardımcı Eğitmen");
  const jury = await user("demo-juri@balikesir.edu.tr", "Demo Jüri");
  const applicant = await user(`demo-basvuru@${STUDENT}`, "Demo Başvuru Sahibi");
  await db.roleAssignment.createMany({ data: [{ userId: admin.id, role: "SYSTEM_ADMIN" }, { userId: applicant.id, role: "APPLICANT" }] });

  const students: { id: string; email: string; fullName: string }[] = [];
  for (let i = 0; i < 24; i++) students.push(await user(i === 0 ? `demo-katilimci@${STUDENT}` : `demo-ogr${String(i).padStart(2, "0")}@${STUDENT}`, name(i)));
  const cat = (i: number): Category => (i % 3 === 2 ? "DESIGNER" : "PROGRAMMER");

  const transcript = await db.fileObject.create({ data: { ownerId: admin.id, visibility: "PRIVATE", storageKey: "seed/ornek-transkript.pdf", originalName: "ornek-transkript.pdf", mime: "application/pdf", size: 1024, sha256: "seed" } });

  const theme = (color: string, version = 1) => ({ version, isActive: true, primaryColor: color, secondaryColor: "#f59e0b", fontFamily: "Inter", layout: { sections: ["hero", "countdown", "about", "schedule", "sponsors", "faq", "games"], heroStyle: "centered" } });
  const base = (slug: string, nameStr: string, year: number, color: string) => ({
    slug, name: nameStr, year, description: `${nameStr}: Balıkesir Üniversitesi öğrencileri için eğitim kampı ve 48 saatlik oyun geliştirme maratonu.`,
    location: "BAÜN Çağış Yerleşkesi, Mühendislik Fakültesi", contact: "gamejam@example.com", rules: "Oyunlar etkinlik süresince sıfırdan geliştirilir. Hazır varlıklar lisansına uygun kullanılmalıdır.",
    settings: defaultEventSettings, themes: { create: theme(color) },
    faqs: { create: [{ question: "Kimler başvurabilir?", answer: "Balıkesir Üniversitesi öğrencileri.", order: 0 }, { question: "Ücretli mi?", answer: "Hayır, katılım ücretsizdir.", order: 1 }] },
    criteria: { create: [{ name: "Motivasyon", weight: 40, maxScore: 10 }, { name: "Deneyim", weight: 35, maxScore: 10 }, { name: "Portfolyo", weight: 25, maxScore: 10 }] },
    juryCriteria: { create: [{ name: "Eğlence", weight: 30, minScore: 1, maxScore: 10, order: 0 }, { name: "Temaya uygunluk", weight: 25, minScore: 1, maxScore: 10, order: 1 }, { name: "Görsel tasarım", weight: 25, minScore: 1, maxScore: 10, order: 2 }, { name: "Teknik", weight: 20, minScore: 1, maxScore: 10, order: 3 }] },
    awardCategories: { create: [{ name: "Genel Sıralama", order: 0 }, { name: "En İyi Görsel Tasarım", order: 1 }] },
    sponsors: { create: [{ name: "Örnek Yazılım A.Ş.", category: "Altın", cashAmount: 20000 }, { name: "Örnek Donanım Ltd.", category: "Ayni", inKindNote: "10 adet oyun kolu" }] },
  });
  const roles = (eventId: string, list: [string, Role][]) => db.roleAssignment.createMany({ data: list.map(([userId, role]) => ({ userId, role, eventId })) });
  const apply = (eventId: string, i: number, status: "SUBMITTED" | "ACCEPTED" | "REJECTED" | "WAITLISTED", confirmed = false) =>
    db.application.create({
      data: {
        eventId, userId: students[i].id, studentNo: `20${20 + (i % 5)}${String(100000 + i).slice(1)}`, fullName: students[i].fullName, phone: `0555000${String(1000 + i).slice(1)}`,
        email: students[i].email, departmentId: depts[cat(i) === "DESIGNER" ? 3 : i % 3], grade: (i % 4) + 1, gpa: (2.2 + (i % 18) / 10).toFixed(2), category: cat(i),
        transcriptFileId: transcript.id, flexibleRole: i % 5 === 0, skillLevel: (["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const)[i % 3],
        primaryArchetype: ARCH[i % ARCH.length], secondaryArchetype: ARCH[(i + 2) % ARCH.length], teamFitConsentAt: new Date(), githubUrl: cat(i) === "PROGRAMMER" ? `https://github.com/ornek-ogr-${i}` : undefined, motivation: "Oyun geliştirmeyi ekip içinde öğrenmek istiyorum.",
        status, finalScore: status === "SUBMITTED" ? null : 60 + (i % 30), isReserve: status === "WAITLISTED",
        ...(status === "ACCEPTED" && { invitation: { create: { deadline: at(3), status: confirmed ? "CONFIRMED" : "PENDING", respondedAt: confirmed ? new Date() : null } } }),
      },
    });

  // ── 1) Başvurusu açık etkinlik
  const e1 = await db.event.create({ data: { ...base(SLUGS[0], "BAÜN Game Jam 2027", 2027, "#7c3aed"), status: "PUBLISHED",
    phases: { create: [{ type: "APPLICATION", startsAt: at(-5), endsAt: at(20) }, { type: "TRAINING", startsAt: at(30), endsAt: at(37) }, { type: "JAM", startsAt: at(40), endsAt: at(42) }, { type: "RESULTS", startsAt: at(43), endsAt: at(60) }] } } });
  await roles(e1.id, [[org.id, "ORGANIZER"]]);
  for (let i = 12; i < 20; i++) await apply(e1.id, i, "SUBMITTED");

  // ── 2) Eğitim ve yarışma aşamasındaki etkinlik
  const e2 = await db.event.create({ data: { ...base(SLUGS[1], "BAÜN Game Jam 2026", 2026, "#0ea5e9"), status: "PUBLISHED",
    settings: { ...defaultEventSettings, teams: { count: 4, programmersPerTeam: 2, designersPerTeam: 1 } },
    phases: { create: [{ type: "APPLICATION", startsAt: at(-40), endsAt: at(-25) }, { type: "TRAINING", startsAt: at(-10), endsAt: at(-2) }, { type: "JAM", startsAt: at(-1, 9), endsAt: at(1, 18) }, { type: "RESULTS", startsAt: at(3), endsAt: at(30) }] },
    jamTheme: { create: { theme: "Yankı", revealAt: at(-1, 9), submissionEnd: at(1, 18) } } } });
  await roles(e2.id, [[org.id, "ORGANIZER"], [inst.id, "INSTRUCTOR"], [asst.id, "ASSISTANT_INSTRUCTOR"], [jury.id, "JURY"]]);
  for (let i = 0; i < 12; i++) await apply(e2.id, i, "ACCEPTED", true);
  for (let i = 12; i < 15; i++) await apply(e2.id, i, "REJECTED");
  await roles(e2.id, students.slice(0, 12).map((s) => [s.id, "PARTICIPANT"]));
  await db.feeRate.createMany({ data: [{ eventId: e2.id, staffRole: "INSTRUCTOR", hourlyRate: 1200 }, { eventId: e2.id, staffRole: "ASSISTANT", hourlyRate: 500 }] });
  const titles = ["Oyun tasarımına giriş", "Godot ile 2D oyun", "Pixel art temelleri", "Ses ve müzik", "Oyun hissi (game feel)"];
  for (const [k, t] of titles.entries()) {
    const s = await db.trainingSession.create({ data: { eventId: e2.id, title: t, location: "Lab 2", startsAt: at(-10 + k * 2, 14), plannedMinutes: 120, actualMinutes: 110, approvedAt: new Date(), approvedById: org.id,
      staff: { create: [{ userId: inst.id, role: "INSTRUCTOR" }, { userId: asst.id, role: "ASSISTANT" }] },
      materials: { create: { uploaderId: inst.id, title: `${t} sunumu`, kind: "LINK", url: "https://example.com/sunum" } } } });
    await db.payout.createMany({ data: [
      { sessionId: s.id, userId: inst.id, staffRole: "INSTRUCTOR", approvedMinutes: 110, rateSnapshot: 1200, amount: 2200, status: k < 2 ? "PAID" : "APPROVED", paidAt: k < 2 ? new Date() : null },
      { sessionId: s.id, userId: asst.id, staffRole: "ASSISTANT", approvedMinutes: 110, rateSnapshot: 500, amount: "916.67" },
    ] });
    await db.attendance.createMany({ data: students.slice(0, 12).map((st, j) => ({ sessionId: s.id, userId: st.id, status: (j + k) % 7 === 0 ? "ABSENT" : (j + k) % 5 === 0 ? "LATE" : "PRESENT", method: "QR" })) });
  }
  for (const [j, st] of students.slice(0, 12).entries())
    await db.creativeInput.createMany({ data: [
      { eventId: e2.id, userId: st.id, kind: "concept", index: 0, value: ["zaman", "gölge", "ayna", "rüzgâr"][j % 4] },
      { eventId: e2.id, userId: st.id, kind: "concept", index: 1, value: ["yalnızlık", "döngü", "büyüme"][j % 3] },
      { eventId: e2.id, userId: st.id, kind: "color", index: 0, value: ["#ff6b6b", "#4ecdc4", "#1a535c"][j % 3] },
      { eventId: e2.id, userId: st.id, kind: "color", index: 1, value: ["#ffe66d", "#f7fff7", "#2b2d42"][j % 3] },
      { eventId: e2.id, userId: st.id, kind: "sentence", index: 0, value: "Her son yeni bir başlangıçtır." },
    ] });
  const teamNames = ["Piksel Korsanları", "Yankı Stüdyo", "Kayıp Kare", "Kod ve Kalem"];
  for (let t = 0; t < 4; t++) {
    const members = [t * 3, t * 3 + 1, t * 3 + 2].map((i) => ({ eventId: e2.id, userId: students[i].id, category: cat(i) }));
    const team = await db.team.create({ data: { eventId: e2.id, name: teamNames[t], repoUrl: `https://github.com/ornek/${t}`, members: { create: members },
      tasks: { create: [{ title: "Temel oynanış", status: "DONE" }, { title: "Ana menü", status: "IN_PROGRESS" }, { title: "Ses efektleri", status: "TODO" }] },
      devlogs: { create: { authorId: students[t * 3].id, body: "İlk prototip hazır, çarpışma sistemini kurduk." } } } });
    if (t < 3) {
      const g = await db.game.create({ data: { eventId: e2.id, teamId: team.id, slug: `ornek-oyun-2026-${t}`, title: `Yankı ${t + 1}`, description: "Sesin yankısıyla yol bulunan bir bulmaca-platform oyunu.", genre: "Bulmaca", engine: "Godot", downloadUrl: "https://example.com/oyun.zip" } });
      const v = await db.gameVersion.create({ data: { gameId: g.id, version: 1, submittedById: students[t * 3].id, notes: "İlk teslim" } });
      if (t === 0) await db.game.update({ where: { id: g.id }, data: { finalVersionId: v.id } });
    }
  }
  await db.supportTicket.create({ data: { teamId: (await db.team.findFirstOrThrow({ where: { eventId: e2.id } })).id, openerId: students[0].id, body: "Dışa aktarma ayarlarında sorun yaşıyoruz." } });
  await db.budgetEntry.createMany({ data: [{ eventId: e2.id, type: "EXPENSE", category: "Yemek", amount: 8500, date: at(-1) }, { eventId: e2.id, type: "EXPENSE", category: "Basılı materyal", amount: 1200, date: at(-12) }] });
  await db.inventoryItem.createMany({ data: [{ eventId: e2.id, name: "Dizüstü bilgisayar", quantity: 12, location: "Lab 2" }, { eventId: e2.id, name: "Çizim tableti", quantity: 4 }] });
  await db.mealPlan.create({ data: { eventId: e2.id, date: at(0, 12), meal: "Öğle yemeği", headcount: 20 } });
  await db.organizerTask.create({ data: { eventId: e2.id, title: "Jüri sunum programını hazırla", assigneeId: org.id, dueAt: at(2) } });
  await db.announcement.create({ data: { eventId: e2.id, title: "Jam teması açıklandı!", body: "Bu yılın teması: Yankı. Başarılar!", audience: ["PARTICIPANT"], publishAt: at(-1, 9), deliveredAt: at(-1, 9), createdById: org.id } });

  // ── 3) Tamamlanmış ve arşivlenmiş etkinlik
  const e3 = await db.event.create({ data: { ...base(SLUGS[2], "BAÜN Game Jam 2025", 2025, "#16a34a"), status: "ARCHIVED",
    phases: { create: [{ type: "APPLICATION", startsAt: at(-400), endsAt: at(-385) }, { type: "TRAINING", startsAt: at(-375), endsAt: at(-368) }, { type: "JAM", startsAt: at(-366), endsAt: at(-364) }, { type: "RESULTS", startsAt: at(-363), endsAt: at(-340) }] },
    jamTheme: { create: { theme: "Kırılgan Denge", revealAt: at(-366), submissionEnd: at(-364) } } } });
  await roles(e3.id, [[org.id, "ORGANIZER"], [inst.id, "INSTRUCTOR"], [jury.id, "JURY"]]);
  for (let i = 15; i < 21; i++) await apply(e3.id, i, "ACCEPTED", true);
  for (let i = 12; i < 15; i++) await apply(e3.id, i, "REJECTED"); // 2026'da tekrar başvuranlar → önceki ret tespiti
  await roles(e3.id, students.slice(15, 21).map((s) => [s.id, "PARTICIPANT"]));
  await db.trainingSession.create({ data: { eventId: e3.id, title: "Unity'ye giriş", location: "Lab 1", startsAt: at(-372), plannedMinutes: 180, actualMinutes: 180, approvedAt: at(-371) } });
  const crit3 = await db.juryCriterion.findMany({ where: { eventId: e3.id } });
  const cat3 = await db.awardCategory.findFirstOrThrow({ where: { eventId: e3.id, order: 0 } });
  for (let t = 0; t < 2; t++) {
    const team = await db.team.create({ data: { eventId: e3.id, name: ["Denge Ustaları", "Kırık Pikseller"][t], members: { create: [15, 16, 17].map((i) => ({ eventId: e3.id, userId: students[i + t * 3].id, category: cat(i + t * 3) })) } } });
    const g = await db.game.create({ data: { eventId: e3.id, teamId: team.id, slug: `ornek-oyun-2025-${t}`, title: ["Terazi", "Kırılgan"][t], description: "Dengeyi korumaya çalışan bir fizik oyunu.", genre: "Fizik", engine: "Unity", downloadUrl: "https://example.com/oyun.zip", isPublished: true, publishedAt: at(-363) } });
    const v = await db.gameVersion.create({ data: { gameId: g.id, version: 1, submittedById: students[15 + t * 3].id, submittedAt: at(-364) } });
    await db.game.update({ where: { id: g.id }, data: { finalVersionId: v.id } });
    await db.juryEvaluation.create({ data: { gameId: g.id, juryId: jury.id, status: "SUBMITTED", submittedAt: at(-363), feedback: "Özgün bir fikir, güzel uygulanmış.", scores: { create: crit3.map((c) => ({ criterionId: c.id, score: 9 - t * 2 })) } } });
    await db.award.create({ data: { categoryId: cat3.id, gameId: g.id, rank: t + 1 } });
  }
  for (let i = 15; i < 21; i++) await db.certificate.create({ data: { eventId: e3.id, userId: students[i].id, type: "PARTICIPANT", serial: newSerial(), issuedAt: at(-362) } });

  console.info("Seed tamamlandı: 3 etkinlik, demo hesaplar (şifre: SEED_DEMO_PASSWORD).");
}

main().finally(() => db.$disconnect());
