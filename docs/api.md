# API

Otomatik üretilir: `node scripts/api-doc.mjs > docs/api.md`.

Uygulama iki tür giriş noktası sunar: **HTTP route'ları** (`src/app/api/**`) ve **server action / servis fonksiyonları** (`src/modules/**`).
Tüm servis fonksiyonları ilk parametre olarak `Principal` (oturumdaki kullanıcı) alır, girdiyi Zod ile doğrular ve yetkiyi sunucuda kontrol eder.

## HTTP route'ları

| Yöntem | Yol | Açıklama |
|---|---|---|
| GET | `/api/files/{id}` | Dosya indirme (özel dosyalar yalnızca yetkiliye, `attachment` + sandbox CSP) |
| GET | `/api/certificates/{id}/pdf` | Belge PDF'i (sahibi veya organizatör) |
| GET | `/api/play/{imzalı-token}/{dosya}` | HTML5 oyun dosyası (sandbox CSP, opak köken) |
| GET | `/api/cron` | Zamanlanmış işler: davet süresi, duyuru, hatırlatma, e-posta kuyruğu (`Authorization: Bearer CRON_SECRET`) |
| GET | `/belge-dogrula/{seri}` | Herkese açık belge doğrulama sayfası |

## Servis fonksiyonları

### `modules/announce/announce.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createAnnouncement` | Etkinlik/rol bazlı duyuru; publishAt ile planlanabilir. Global duyuru yalnızca sistem yöneticisi. |
| `deliverAnnouncements` | Zamanı gelen duyuruları hedef kitleye uygulama içi (ve isteğe bağlı e-posta) bildirim olarak dağıtır. Tekrar teslim yok. |
| `myAnnouncements` | Kullanıcının rollerine ve etkinliklerine uyan yayınlanmış duyurular. |
| `sendReminders` | Hatırlatmalar: süresi yaklaşan davet, teslim ve jüri değerlendirmesi. Aynı tür bildirim 24 saatte bir gider. |
| `getAnnouncement` | — |

### `modules/application/application.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `submitApplication` | Başvuru: yalnızca doğrulanmış üniversite e-postası; dosya sahipliği ve boyutu; dinamik zorunlu alanlar. |
| `updateMyApplication` | Süre içinde güncelleme: yalnızca sahibi, yalnızca karar verilmemiş başvuru. |
| `myApplications` | — |
| `listApplications` | — |
| `previousRejections` | Önceki yıllarda (başka etkinlikte) reddedilenler öğrenci numarasıyla tespit edilir (kabul testi 03). |
| `scoreApplication` | Organizatör bağımsız puan verir; başkasının puanını göremez/değiştiremez. |
| `computeScore` | Saf hesaplama (birim testli): ağırlıklı ortalama 0-100 + öncelik bonusları. |
| `computeRanking` | — |
| `decide` | Kontenjan kontrollü kabul. Etkinlik satırı FOR UPDATE ile kilitlenir: son kontenjan için eş zamanlı iki kabul kotayı aşamaz (kabul testi 02). E-posta outbox'a aynı transaction'da yazılır; gönderim hatası kabulü geri almaz (kabul testi 04). / async function acceptInTx(tx: Tx, appId: string, actorId: string \| null, reason: string \| null, manual: boolean) { const app = await tx.application.findUniqueOrThrow({ where: { id: appId }, include: { event: true } }); await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${app.eventId} FOR UPDATE`; if (["ACCEPTED", "WITHDRAWN"].includes(app.status)) throw new AppError("CONFLICT", "Başvuru bu duruma alınamaz."); const s = parseSettings(app.event.settings); const quota = app.category === "PROGRAMMER" ? s.quotas.programmer : s.quotas.designer; const taken = await tx.application.count({ where: { eventId: app.eventId, category: app.category, status: "ACCEPTED" } }); if (taken >= quota) throw new AppError("CONFLICT", "Bu kategori için kontenjan dolu."); await tx.application.update({ where: { id: appId }, data: { status: "ACCEPTED", isReserve: false, manualOverride: manual, decisionNote: reason } }); const deadline = new Date(Date.now() + s.selection.invitationDays 86400_000); await tx.invitation.upsert({ where: { applicationId: appId }, create: { applicationId: appId, deadline }, update: { deadline, status: "PENDING", respondedAt: null } }); await enqueueEmail(app.email, "application.accepted", { name: app.fullName, event: app.event.name, deadline: deadline.toISOString(), url: `${env.APP_URL}/basvurularim` }, tx); await audit({ actorId, eventId: app.eventId, action: manual ? "application.accept_manual" : "application.accept", entity: "Application", entityId: appId, meta: reason ? { reason } : undefined }, tx); } / Gerekçeli manuel karar (kabul / yedek / ret). |
| `finalizeSelection` | Sıralamaya göre kontenjan kadar asil kabul edilir, kalanlar sıralı yedek listeye alınır. |
| `respondInvitation` | Katılım onayı/reddi: yalnızca başvuru sahibi, yalnızca süre içinde. |
| `expireInvitations` | Zamanlanmış iş: süresi dolan davetleri kapatır ve yedekten sıradakini davet eder. |
| `exportApplicationsCsv` | CSV dışa aktarma; formül enjeksiyonuna karşı hücreler kaçışlanır. |
| `refreshGithub` | GitHub özetini yeniler; servis kesintisinde mevcut veriyi korur. |

### `modules/application/github.ts`

| Fonksiyon | Açıklama |
|---|---|
| `fetchGithubSnapshot` | GitHub API ile herkese açık profil özeti. Kesinti/zaman aşımında null döner: sistem çalışmaya devam eder (kabul testi 21). |

### `modules/archive/archive.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `getArchive` | Arşiv: yalnızca ARCHIVED etkinlikler; etkinliğin kendi (aktif) tema sürümüyle. Kişisel veri yayımlanmaz: yalnızca ad-soyad ve rol; e-posta, öğrenci no, telefon, puan, transkript yok. |
| `searchArchive` | — |

### `modules/auth/auth.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `register` | Başvuru sahibi hesabı oluşturur, doğrulama e-postası kuyruğa yazar. E-posta zaten kayıtlıysa bilgi sızdırmaz. |
| `verifyEmail` | — |
| `login` | — |
| `requestPasswordReset` | Her zaman aynı yanıtı döner (kullanıcı varlığı sızdırılmaz). |
| `resetPassword` | Şifre sıfırlama ve aktivasyon/geçici şifre bağlantısı: token tek kullanımlık, tüm oturumlar iptal edilir. |
| `changePassword` | — |

### `modules/auth/session.repo.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createSession` | — |
| `validateSession` | Geçerli oturumun kullanıcısını döner; süresi dolmuş, iptal edilmiş, boşta kalmış veya pasif kullanıcıyı reddeder. |

### `modules/auth/token.repo.ts`

| Fonksiyon | Açıklama |
|---|---|
| `issueToken` | Yeni token üretir; aynı türdeki eski kullanılmamış token'ları geçersiz kılar. |
| `consumeToken` | Token'ı atomik olarak tüketir (koşullu UPDATE): eş zamanlı iki istekten yalnızca biri başarılı olur. Geçersiz/süresi dolmuş/kullanılmış ise null döner. |

### `modules/budget/budget.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `addBudgetEntry` | — |
| `removeBudgetEntry` | — |
| `budgetSummary` | Etkinlik maliyet raporu: gelir (sponsor nakdi + gelir kayıtları), gider (kayıtlar + eğitmen hakedişleri). |
| `budgetCsv` | — |
| `upsertInventory` | — |
| `addMeal` | — |
| `addOrganizerTask` | Organizatörler arası görev dağılımı: atanan kişi o etkinliğin organizatörü olmalı. |
| `setOrganizerTaskStatus` | — |
| `logistics` | — |

### `modules/certificate/certificate.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `issueCertificates` | Tahmin edilemez, okunabilir seri no (karışan karakterler yok). / const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; export const newSerial = () => Array.from(randomBytes(12), (b) => ALPHA[b % ALPHA.length]).join("").replace(/(.{4})/g, "$1-").slice(0, 14); type Issue = { userId: string; type: CertificateType; detail: string }; / Koşula göre otomatik belge tanımlama: katılımcı → devam eşiği (+ ayara göre takım teslimi), eğitmen/yardımcı → onaylı eğitim, jüri → gönderilmiş değerlendirme, ödül → kazanan takım üyeleri. Var olan belge tekrar üretilmez. |
| `verifyCertificate` | Herkese açık doğrulama: yalnızca belge geçerliliği, ad ve etkinlik (başka kişisel veri yok). İptal edilen belge geçersizdir (kabul testi 22). |
| `revokeCertificate` | — |
| `myCertificates` | — |
| `certificatePdf` | Belge PDF'i: etkinlik şablonu (varsa) + doğrulama QR kodu. Sahibi veya organizatör indirebilir; iptal edilmiş belge üretilmez. |
| `renderPdf` | — |

### `modules/event/event.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createThemeVersion` | Arşivlenmiş etkinlik değiştirilemez: geçmiş kayıtlar korunur (Gereksinim 18). / async function loadEditable(tx: Tx, eventId: string) { const e = await tx.event.findUnique({ where: { id: eventId }, select: { id: true, status: true } }); if (!e) throw new AppError("NOT_FOUND", "Etkinlik bulunamadı."); if (e.status === "ARCHIVED") throw new AppError("CONFLICT", "Arşivlenmiş etkinlik değiştirilemez."); return e; } export async function createEvent(p: Principal \| null, input: unknown) { authorize(p, "event.create"); const data = eventCreateSchema.parse(input); return db.$transaction(async (tx) => { if (await tx.event.findUnique({ where: { slug: data.slug }, select: { id: true } })) throw new AppError("CONFLICT", "Bu kısa ad kullanımda."); const src = data.copyFromEventId ? await tx.event.findUnique({ where: { id: data.copyFromEventId }, include: { formFields: true, criteria: true, juryCriteria: true, faqs: true, awardCategories: true, emailTemplates: true, themes: { where: { isActive: true } } }, }) : null; if (data.copyFromEventId && !src) throw new AppError("NOT_FOUND", "Kopyalanacak etkinlik bulunamadı."); const strip = <T extends { id: string; eventId: string \| null }>(rows: T[]) => rows.map((row) => { const { id: _id, eventId: _eventId, ...r } = row; // eslint-disable-line @typescript-eslint/no-unused-vars return r; }); const t = src?.themes[0]; const event = await tx.event.create({ data: { slug: data.slug, name: data.name, year: data.year, description: data.description, location: data.location, contact: data.contact, rules: data.rules ?? src?.rules, settings: (src?.settings ?? defaultEventSettings) as Prisma.InputJsonValue, copiedFromId: src?.id, roles: { create: { userId: p.id, role: "ORGANIZER" } }, ...(src && { formFields: { create: strip(src.formFields).map((f) => ({ ...f, options: f.options ?? undefined })) }, criteria: { create: strip(src.criteria) }, juryCriteria: { create: strip(src.juryCriteria) }, faqs: { create: strip(src.faqs) }, awardCategories: { create: strip(src.awardCategories) }, emailTemplates: { create: strip(src.emailTemplates) }, }), themes: t ? { create: { version: 1, isActive: true, primaryColor: t.primaryColor, secondaryColor: t.secondaryColor, fontFamily: t.fontFamily, layout: t.layout as Prisma.InputJsonValue, logoFileId: t.logoFileId, coverFileId: t.coverFileId, bgFileId: t.bgFileId } } : undefined, }, }); await audit({ actorId: p.id, eventId: event.id, action: src ? "event.copy" : "event.create", entity: "Event", entityId: event.id, meta: src ? { from: src.id } : undefined }, tx); return event; }); } export async function updateEvent(p: Principal \| null, input: unknown) { const { eventId, ...data } = eventUpdateSchema.parse(input); authorize(p, "event.manage", eventId); return db.$transaction(async (tx) => { await loadEditable(tx, eventId); const e = await tx.event.update({ where: { id: eventId }, data }); await audit({ actorId: p.id, eventId, action: "event.update", entity: "Event", entityId: eventId, meta: { fields: Object.keys(data) } }, tx); return e; }); } export async function updateSettings(p: Principal \| null, input: unknown) { const { eventId, settings } = eventSettingsUpdateSchema.parse(input); authorize(p, "event.manage", eventId); return db.$transaction(async (tx) => { await loadEditable(tx, eventId); await tx.event.update({ where: { id: eventId }, data: { settings } }); await audit({ actorId: p.id, eventId, action: "event.settings", entity: "Event", entityId: eventId }, tx); }); } export async function setStatus(p: Principal \| null, input: unknown) { const { eventId, status } = eventStatusSchema.parse(input); authorize(p, "event.manage", eventId); return db.$transaction(async (tx) => { const e = await tx.event.findUnique({ where: { id: eventId }, select: { status: true, _count: { select: { themes: { where: { isActive: true } } } } } }); if (!e) throw new AppError("NOT_FOUND", "Etkinlik bulunamadı."); if (!ALLOWED_TRANSITIONS[e.status].includes(status)) throw new AppError("CONFLICT", `${e.status} → ${status} geçişi yapılamaz.`); if (status === "PUBLISHED" && e._count.themes === 0) throw new AppError("VALIDATION", "Yayınlamadan önce bir tema etkinleştirin."); // Koşullu güncelleme: eş zamanlı iki geçişten yalnızca biri uygulanır. const r = await tx.event.updateMany({ where: { id: eventId, status: e.status }, data: { status } }); if (r.count !== 1) throw new AppError("CONFLICT", "Etkinlik durumu değişti, sayfayı yenileyin."); await audit({ actorId: p.id, eventId, action: "event.status", entity: "Event", entityId: eventId, meta: { from: e.status, to: status } }, tx); }); } export async function setPhases(p: Principal \| null, input: unknown) { const { eventId, phases } = phasesSchema.parse(input); authorize(p, "event.manage", eventId); return db.$transaction(async (tx) => { await loadEditable(tx, eventId); await tx.eventPhase.deleteMany({ where: { eventId, type: { notIn: phases.map((x) => x.type) } } }); for (const ph of phases) await tx.eventPhase.upsert({ where: { eventId_type: { eventId, type: ph.type } }, create: { eventId, ...ph }, update: { startsAt: ph.startsAt, endsAt: ph.endsAt }, }); await audit({ actorId: p.id, eventId, action: "event.phases", entity: "Event", entityId: eventId }, tx); }); } / Her kayıt yeni bir tema sürümü oluşturur; eski sürümler değişmez (geçmiş temalar korunur). |
| `activateTheme` | — |
| `addFaq` | — |
| `addSponsor` | — |
| `removeFaq` | Alt kayıt silme: kaydın gerçekten o etkinliğe ait olduğu where koşuluyla doğrulanır (IDOR yok). |
| `removeSponsor` | — |
| `getEventPage` | Herkese açık etkinlik sayfası. Taslak yalnızca yetkiliye görünür (ön izleme). previewVersion ile yetkili, henüz aktif olmayan tema sürümünü görebilir. |
| `listPublicEvents` | — |
| `parseSettings` | — |

### `modules/files/file-policy.ts`

| Fonksiyon | Açıklama |
|---|---|
| `hasDangerousPdfContent` | Dosya türleri: uzantıya/istemci MIME'ına güvenilmez, içerik imzası (magic bytes) kontrol edilir. / export const FILE_KINDS = { transcript: { mimes: ["application/pdf"], maxBytes: 10 1024 1024, visibility: "PRIVATE" }, image: { mimes: ["image/png", "image/jpeg", "image/webp"], maxBytes: 5 1024 1024, visibility: "PUBLIC" }, gamebuild: { mimes: ["application/zip"], maxBytes: 100 1024 1024, visibility: "PRIVATE" }, media: { mimes: ["image/png", "image/jpeg", "image/webp"], maxBytes: 10 1024 1024, visibility: "PUBLIC" }, material: { mimes: ["application/pdf", "image/png", "image/jpeg", "application/zip"], maxBytes: 50 1024 1024, visibility: "PRIVATE" }, } as const; export type FileKind = keyof typeof FILE_KINDS; const SIGNATURES: { mime: string; bytes: number[]; offset?: number }[] = [ { mime: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF- { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }, { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] }, { mime: "image/webp", bytes: [0x57, 0x45, 0x42, 0x50], offset: 8 }, { mime: "application/zip", bytes: [0x50, 0x4b, 0x03, 0x04] }, ]; export function sniffMime(buf: Buffer): string \| null { for (const s of SIGNATURES) { const o = s.offset ?? 0; if (buf.length >= o + s.bytes.length && s.bytes.every((b, i) => buf[o + i] === b)) { if (s.mime === "image/webp" && buf.toString("ascii", 0, 4) !== "RIFF") continue; return s.mime; } } return null; } / PDF içinde çalıştırılabilir içerik (JavaScript, otomatik eylem, gömülü dosya) reddedilir. |
| `sanitizeFileName` | Kullanıcı dosya adı yalnızca gösterim için saklanır; depolama anahtarı rastgeledir. |

### `modules/files/files.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `uploadFile` | — |
| `readFileFor` | Dosya okuma yetkisi: herkese açık dosya veya sahibi; transkript için yalnızca ilgili etkinlikte başvuru değerlendirme yetkisi olanlar (kabul testi 06). |

### `modules/jam/game.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `submitVersion` | Son tarih kontrolü: süre bitince yalnızca organizatör (denetim kaydıyla) değişiklik yapabilir (kabul testi 13). / async function assertOpen(p: Principal, eventId: string) { const { start, end } = await jamDeadline(eventId); const now = new Date(); if (can(p, "event.manage", eventId)) return true; if (now < start) throw new AppError("CONFLICT", "Jam henüz başlamadı."); if (now > end) throw new AppError("CONFLICT", "Teslim süresi doldu."); return false; } const slugify = (s: string) => s.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-\|-$/g, "").slice(0, 50) \|\| "oyun"; export async function saveGame(p: Principal \| null, input: unknown) { const { teamId, screenshotFileIds, credits, ...d } = gameSchema.parse(input); const { team } = await assertTeamAccess(p, teamId, true); const privileged = await assertOpen(p!, team.eventId); const files = [d.coverFileId, ...screenshotFileIds].filter(Boolean) as string[]; if (files.length && (await db.fileObject.count({ where: { id: { in: files }, ownerId: p!.id, visibility: "PUBLIC" } })) !== new Set(files).size) throw new AppError("VALIDATION", "Görsel dosyaları geçersiz."); const memberIds = new Set((await db.teamMember.findMany({ where: { teamId }, select: { userId: true } })).map((m) => m.userId)); if (credits.some((c) => !memberIds.has(c.userId))) throw new AppError("VALIDATION", "Emeği geçenler takım üyesi olmalı."); return db.$transaction(async (tx) => { const existing = await tx.game.findUnique({ where: { teamId } }); const game = existing ? await tx.game.update({ where: { id: existing.id }, data: d }) : await tx.game.create({ data: { ...d, teamId, eventId: team.eventId, slug: `${slugify(d.title)}-${randomBytes(3).toString("hex")}` } }); await tx.gameScreenshot.deleteMany({ where: { gameId: game.id } }); await tx.gameScreenshot.createMany({ data: screenshotFileIds.map((fileId, order) => ({ gameId: game.id, fileId, order })) }); await tx.gameCredit.deleteMany({ where: { gameId: game.id } }); await tx.gameCredit.createMany({ data: credits.map((c) => ({ gameId: game.id, ...c })) }); await audit({ actorId: p!.id, eventId: team.eventId, action: privileged ? "game.save_privileged" : "game.save", entity: "Game", entityId: game.id }, tx); return game; }); } const versionSchema = z.object({ gameId: id, buildFileId: id.optional(), isHtml5: z.boolean().default(false), notes: z.string().trim().max(2000).optional() }); / Sürümlü teslim: her teslim yeni sürüm numarası alır, zaman damgası ve teslim eden kaydedilir. |
| `finalizeVersion` | Jüriye sunulacak sürüm kesinleştirilir; süre bitince takım değiştiremez. |
| `publishGame` | Organizatör onayı ile yayın; kesinleşmiş sürüm yoksa en son sürüm kesinleştirilir. |
| `getGamePage` | Kalıcı oyun sayfası: yayınlanmışsa herkese, değilse yalnızca takım ve organizatöre. |

### `modules/jam/jam.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `setJamTheme` | — |
| `getJamInfo` | Tema yalnızca açıklama zamanı geldiğinde döner (otomatik açıklama). Öncesinde organizatör dışında hiç kimse metne ulaşamaz; sorgu tema alanını hiç seçmez (kabul testi 11). |
| `extendJam` | — |
| `jamDeadline` | — |
| `createTask` | — |
| `updateTask` | — |
| `postDevlog` | — |
| `openTicket` | — |
| `updateTicket` | Destek talebini eğitmen/yardımcı veya organizatör üstlenir ve kapatır. |
| `workspace` | — |
| `jamOverview` | Organizatör izleme ekranı: takım başına görev, devlog, teslim ve açık talep durumu. |

### `modules/jury/jury.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `setJuryCriteria` | Dinamik kriterler; değerlendirme başladıktan sonra değiştirilemez (onaylı puanlar korunur). |
| `saveEvaluation` | Bağımsız değerlendirme: jüri yalnızca kendi kaydını (gameId + kendi id'si) yazar; başkasınınkine erişemez. Taslak olarak kaydedilebilir; gönderildikten sonra kilitlenir (kabul testi 14). |
| `myEvaluation` | — |
| `missingEvaluations` | Eksik değerlendirme takibi: atanan jüri × kesinleşmiş oyun matrisi. |
| `weightedScore` | Saf hesap: gönderilmiş değerlendirmelerin ağırlıklı ortalaması (0-100). |
| `computeResults` | Nihai puan ve sıralama. Eşitlik kuralı: (1) ilk kriterde yüksek ortalama, (2) daha erken kesinleşen teslim. Yalnızca SUBMITTED değerlendirmeler sayılır. |
| `getResults` | Sonuçlar RESULTS aşaması başlayınca herkese açılır; öncesinde yalnızca organizatör görür. |
| `assignAward` | — |
| `castVote` | Giriş yapmış kullanıcı etkinlik başına tek oy verir (DB benzersizliği; eş zamanlı oylarda da tutarlı — kabul testi 24). Takım üyesi kendi oyununa oy veremez; IP başına hız sınırı; sonuç açıklandıktan sonra oy alınmaz. |
| `voteCounts` | — |

### `modules/media/media.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createPost` | Katılımcı ve organizatörler paylaşım yapar; yalnızca kendi yüklediği görsel kullanılabilir. |
| `listPosts` | Görünürlük: PUBLIC herkese; EVENT yalnızca etkinlik üyelerine; gizlenmiş içerik yalnızca moderatöre. |
| `toggleLike` | — |
| `addComment` | — |
| `reportPost` | Uygunsuz içerik bildirimi; eşik aşılınca içerik moderasyon bekleyene kadar otomatik gizlenir. |
| `moderatePost` | — |
| `deletePost` | — |
| `createAlbum` | — |
| `liveWall` | Büyük ekran canlı paylaşım duvarı: yalnızca herkese açık ve görünür son paylaşımlar. |

### `modules/notify/mailer.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createMailer` | SMTP_URL yoksa (geliştirme/test) e-posta gönderilmez, yalnızca konsola özet düşülür (alıcı adresi loglanmaz). |

### `modules/notify/notifications.ts`

| Fonksiyon | Açıklama |
|---|---|
| `notifyUsers` | — |
| `notifyEventRole` | — |
| `myNotifications` | — |
| `markRead` | Yalnızca kendi bildirimini okundu işaretler (where içinde userId: IDOR yok). |

### `modules/notify/outbox-worker.ts`

| Fonksiyon | Açıklama |
|---|---|
| `processOutbox` | Kuyruktaki e-postaları gönderir. FOR UPDATE SKIP LOCKED: paralel worker'lar aynı e-postayı iki kez almaz. Hata: üstel geri çekilme ile yeniden denenir, 5 denemeden sonra FAILED (panelden yeniden kuyruğa alınabilir). |

### `modules/notify/templates.ts`

| Fonksiyon | Açıklama |
|---|---|
| `render` | Varsayılan şablonlar; EmailTemplate tablosundaki etkinliğe/global kayıt bunları geçersiz kılar (panelden yönetilir). / export const DEFAULT_TEMPLATES: Record<string, { subject: string; body: string }> = { "auth.verify_email": { subject: "E-posta adresinizi doğrulayın", body: "Merhaba {{name}},\n\nHesabınızı doğrulamak için: {{url}}\n\nBağlantı 24 saat geçerlidir." }, "auth.password_reset": { subject: "Şifre sıfırlama", body: "Merhaba {{name}},\n\nŞifrenizi sıfırlamak için: {{url}}\n\nBağlantı 30 dakika geçerlidir. Bu isteği siz yapmadıysanız dikkate almayın." }, "auth.activation": { subject: "Hesabınızı etkinleştirin", body: "Merhaba {{name}},\n\nHesabınızı etkinleştirip şifrenizi belirlemek için: {{url}}" }, announcement: { subject: "{{title}}", body: "Merhaba {{name}},\n\n{{body}}" }, "application.received": { subject: "{{event}} başvurunuz alındı", body: "Merhaba {{name}},\n\n{{event}} için başvurunuz alındı. Sonucu panelinizden takip edebilirsiniz." }, "application.accepted": { subject: "{{event}} başvurunuz kabul edildi", body: "Tebrikler {{name}}!\n\n{{event}} için kabul edildiniz. Katılımınızı {{deadline}} tarihine kadar onaylayın: {{url}}" }, "application.rejected": { subject: "Başvuru sonucu", body: "Merhaba {{name}},\n\nBu yıl başvurunuzu kabul edemedik. Sonraki etkinliklerde başvurunuza öncelik tanınacaktır." }, }; const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!); / {{alan}} yer tutucularını doldurur; HTML çıktısında değerler kaçışlanır. |

### `modules/play/play.ts`

| Fonksiyon | Açıklama |
|---|---|
| `signPlayToken` | — |
| `verifyPlayToken` | — |
| `safeEntryPath` | — |
| `loadBuild` | — |

### `modules/report/report.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `eventDashboard` | Etkinlik paneli: başvuru dağılımları, tekrar başvuru, devam, eğitim saati, hakediş, teslim, jüri ilerlemesi. |
| `yearComparison` | Yıllar arası karşılaştırma (sistem geneli). |
| `dashboardCsv` | — |

### `modules/team/creative.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `saveCreativeInputs` | Yaratıcı girdiler: tür ve sayıları etkinlik ayarından; Jam başlangıcına kadar düzenlenebilir. |
| `getCreativeInputs` | Görünürlük: kişi kendi girdisini her zaman görür; takımlar kurulduktan sonra yalnızca takım arkadaşları görür. Organizatör eksik takibi için görebilir. Diğer herkese kapalı. |
| `missingCreativeInputs` | Eksik girdi takibi: beklenen sayıdan az girdisi olan katılımcılar. |

### `modules/team/team-builder.ts`

| Fonksiyon | Açıklama |
|---|---|
| `buildTeams` | — |

### `modules/team/team.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `previewTeams` | Takıma girecekler: katılımı onaylanmış (PARTICIPANT rolü olan) ve kabul edilmiş başvurusu bulunanlar. / async function eligible(eventId: string): Promise<Person[]> { const rows = await db.application.findMany({ where: { eventId, status: "ACCEPTED", invitation: { status: "CONFIRMED" }, user: { roles: { some: { eventId, role: "PARTICIPANT" } } } }, select: { userId: true, category: true }, }); return rows; } async function assertBeforeJam(eventId: string) { const jam = await db.eventPhase.findUnique({ where: { eventId_type: { eventId, type: "JAM" } } }); if (jam && new Date() >= jam.startsAt) throw new AppError("CONFLICT", "Jam başladıktan sonra takımlar yeniden oluşturulamaz."); } / Ön izleme: kurallara göre dağıtım üretir ve geçmişe (uygulanmamış) kaydeder. |
| `applyGeneration` | Ön izlemeyi uygular: mevcut takımlar silinip yeniden kurulur (yalnızca Jam öncesi). |
| `moveMember` | Gerekçeli manuel değişiklik. |
| `removeParticipant` | Katılımcı ayrıldığında: takımdan çıkarılır ve etkinlik katılımcı rolü kaldırılır. Takım alanı yetkisi üyelikten türediği için erişim anında kesilir (kabul testi 12). |
| `assertTeamAccess` | Takım alanı erişimi: üye, organizatör veya etkinliğin eğitmenleri (destek için). |
| `updateTeamProfile` | — |
| `myTeam` | — |
| `generationHistory` | — |

### `modules/training/access.ts`

| Fonksiyon | Açıklama |
|---|---|
| `loadSession` | — |
| `assertCanViewSession` | Eğitim içeriğini görebilenler: organizatör, o eğitimin eğitmenleri, etkinliğin katılımcıları. |
| `assertCanRunSession` | Eğitimi yönetebilenler: organizatör veya o eğitimin eğitmen/yardımcısı. |

### `modules/training/attendance.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `markAttendance` | Manuel yoklama; mevcut kayıt değişirse eski/yeni durum ve gerekçe geçmişe yazılır. |
| `createQrCode` | Süreli QR kodu: yalnızca özeti saklanır, süresi etkinlik ayarından gelir. |
| `checkInWithQr` | QR ile yoklama: süresi dolmuş kod ve mükerrer kayıt reddedilir (kabul testleri 08, 09). |
| `attendanceSummary` | Devam oranı: (katıldı + geç) / (başlamış eğitimler − mazeretli). Koşul etkinlik ayarındaki eşikten gelir. Kişi yalnızca kendi durumunu, organizatör herkesi görür. |
| `sendAttendanceWarnings` | Eşiğin altına düşen katılımcıları bulur ve uyarı bildirimi gönderir. |
| `attendanceHistory` | — |

### `modules/training/payout.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `setFeeRate` | Ücret = saatlik tarife × dakika / 60, kuruş hassasiyetinde (Decimal; float yok). / export const calcAmount = (rate: Prisma.Decimal \| number, minutes: number) => new D(rate).mul(minutes).div(60).toDecimalPlaces(2); / Tarife değişikliği yeni kayıt olarak eklenir; geçmiş tarifeler ve onaylı hakedişler değişmez. |
| `resolveRate` | En özel tarife kazanır: kişi+eğitim > kişi > eğitim > etkinlik varsayılanı; her grupta en güncel. |
| `approveDuration` | Organizatör gerçekleşen süreyi onaylar; her eğitmen için hakediş o anki tarifeyle hesaplanıp sabitlenir. |
| `correctPayout` | Süre düzeltmesi: ödenmiş hakediş değiştirilemez; her düzeltme eski/yeni değer ve gerekçeyle kaydedilir. |
| `setPayoutStatus` | — |
| `myPayouts` | Eğitmen yalnızca kendi hakedişlerini görür (kabul testi 18). |
| `getPayout` | — |
| `payoutReport` | Kişi bazında toplam süre/hakediş ve etkinlik toplam eğitim maliyeti. |
| `payoutReportCsv` | — |

### `modules/training/training.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createSession` | — |
| `updateSession` | Program değişikliği katılımcılara ve eğitmenlere bildirilir. |
| `schedule` | — |
| `addMaterial` | — |
| `materials` | — |
| `askQuestion` | — |
| `answerQuestion` | — |
| `submitFeedback` | — |

### `modules/users/users.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `revokeRole` | Etkinlik organizatörünün kendi etkinliğinde atayabileceği roller. Global roller yalnızca sistem yöneticisi. / const EVENT_ASSIGNABLE = new Set(["ORGANIZER", "INSTRUCTOR", "ASSISTANT_INSTRUCTOR", "JURY", "PARTICIPANT"]); function assertCanChangeRole(p: Principal, role: string, eventId: string \| null) { if (can(p, "user.manage")) return; if (eventId && EVENT_ASSIGNABLE.has(role) && can(p, "event.manage", eventId)) return; throw new AppError("FORBIDDEN", "Bu rolü atama yetkiniz yok."); } export async function assignRole(p: Principal \| null, input: unknown) { requireAuth(p); const { userId, role, eventId } = roleChangeSchema.parse(input); assertCanChangeRole(p, role, eventId); if (role === "SYSTEM_ADMIN" && eventId) throw new AppError("VALIDATION", "Sistem yöneticisi rolü etkinliğe bağlanamaz."); return db.$transaction(async (tx) => { const existing = await tx.roleAssignment.findFirst({ where: { userId, role, eventId } }); const r = existing ?? (await tx.roleAssignment.create({ data: { userId, role, eventId } })); await audit({ actorId: p.id, eventId, action: "role.assign", entity: "User", entityId: userId, meta: { role } }, tx); return r; }); } / Rol kaldırılınca kullanıcının oturumları iptal edilir: yetkiler anında güncellenir (kabul testi 12). |
| `setUserActive` | — |
| `updateOwnProfile` | Kullanıcı yalnızca kendi profilini düzenler (IDOR yok: hedef id istemciden alınmaz). |
