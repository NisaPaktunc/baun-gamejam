# API

Otomatik üretilir: `node scripts/api-doc.mjs > docs/api.md`.

Uygulama iki tür giriş noktası sunar: **HTTP route'ları** (`src/app/api/**`) ve **server action / servis fonksiyonları** (`src/modules/**`).
Kullanıcı adına çalışan servis fonksiyonları ilk parametre olarak `Principal` (oturumdaki kullanıcı) alır, girdiyi Zod ile doğrular ve yetkiyi sunucuda kontrol eder. İstisnalar: giriş öncesi işlemler (giriş, girişsiz başvuru, şifre sıfırlama), zamanlanmış işler (yalnızca `/api/cron` çağırır) ve saf yardımcı fonksiyonlar.
Hatalar `{ "error": "…" }` gövdesi ve uygun durum koduyla döner: 401 giriş gerekli, 403 yetki yok, 404 bulunamadı, 409 çakışma, 422 geçersiz girdi, 429 çok fazla deneme.

## HTTP route'ları

| Yöntem | Yol | Açıklama |
|---|---|---|
| GET | `/api/files/{id}` | Dosya indirme (özel dosyalar yalnızca yetkiliye, `attachment` + sandbox CSP; videoda `Range` desteği) |
| POST | `/api/uploads` | 4 MB'ı aşan dosya için parçalı yükleme başlatır: `{ name, size }` → `{ id }` (ziyaretçi en fazla 10 MB; hız sınırlı) |
| PUT | `/api/uploads/{id}?i={sıra}` | Dosyanın bir parçasını (ham bayt, en fazla 3 MB) geçici saklar; yalnızca yüklemeyi başlatan |
| GET | `/api/export/{rapor, rapor-pdf, basvurular, butce, hakedis}?event={id}` | CSV ve PDF dışa aktarma (yetki serviste) |
| GET | `/api/certificates/{id}/pdf` | Belge PDF'i (sahibi veya organizatör) |
| GET | `/api/play/{imzalı-token}/{dosya}` | HTML5 oyun dosyası (sandbox CSP, opak köken) |
| GET | `/api/cron` | Zamanlanmış işler: davet süresi, duyuru, hatırlatma, e-posta kuyruğu, veri saklama temizliği (`Authorization: Bearer CRON_SECRET`) |
| GET | `/belge-dogrula/{seri}` | Herkese açık belge doğrulama sayfası |

## Servis fonksiyonları

### `modules/announce/announce.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createAnnouncement` | Etkinlik/rol bazlı duyuru; publishAt ile planlanabilir. Global duyuru yalnızca sistem yöneticisi. |
| `deliverAnnouncements` | Zamanı gelen duyuruları hedef kitleye uygulama içi (ve isteğe bağlı e-posta) bildirim olarak dağıtır. Tekrar teslim yok. |
| `myAnnouncements` | Kullanıcının rollerine ve etkinliklerine uyan yayınlanmış duyurular. |
| `getAnnouncement` | — |
| `eventAnnouncements` | Organizatör listesi: etkinliğin tüm duyuruları (zamanlanmışlar dahil). |

### `modules/announce/reminders.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `sendReminders` | Süresi yaklaşan başvuru, davet, eğitim, oyun teslimi ve jüri değerlendirmesi. Süreler etkinlik ayarındadır; 0 kapatır. |

### `modules/application/application.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `submitApplication` | Başvuru: yalnızca doğrulanmış üniversite e-postası; dosya sahipliği ve boyutu; dinamik zorunlu alanlar. |
| `submitGuestApplication` | Girişsiz başvuru: ziyaretçiden şifre istenmez. E-postaya bağlı, şifresiz (giriş yapamayan) bir başvuru sahibi kaydı, transkript ve başvuru tek transaction'da oluşturulur. Giriş yalnızca kabul edilenlere açılır: kabulde aktivasyon bağlantısı gider (acceptInTx), şifre o zaman belirlenir ve e-posta o zaman doğrulanır. |
| `updateMyApplication` | Süre içinde güncelleme: yalnızca sahibi, yalnızca karar verilmemiş başvuru. |
| `trackApplication` | Girişsiz başvuru takibi: durum her zaman, form (kişisel veri) yalnızca hesabı olmayan sahibine ve düzenleme açıkken döner. |
| `updateTrackedApplication` | Takip bağlantısıyla güncelleme: kurallar (süre, durum, dosya sahipliği) girişli güncellemeyle aynıdır. |
| `myApplications` | — |
| `listApplications` | — |
| `previousRejections` | Önceki yıllarda (başka etkinlikte) reddedilenler öğrenci numarasıyla tespit edilir (kabul testi 03). |
| `scoreApplication` | Organizatör bağımsız puan verir; başkasının puanını göremez/değiştiremez. |
| `computeScore` | Saf hesaplama (birim testli): ağırlıklı ortalama 0-100 + öncelik bonusları. |
| `computeRanking` | — |
| `decide` | Gerekçeli manuel karar (kabul / yedek / ret). |
| `finalizeSelection` | Sıralamaya göre kontenjan kadar asil kabul edilir, kalanlar sıralı yedek listeye alınır. |
| `respondInvitation` | Katılım onayı/reddi: yalnızca başvuru sahibi, yalnızca süre içinde. |
| `expireInvitations` | Zamanlanmış iş: süresi dolan davetleri kapatır ve yedekten sıradakini davet eder. |
| `exportApplicationsCsv` | CSV dışa aktarma; formül enjeksiyonuna karşı hücreler kaçışlanır. |
| `refreshGithub` | GitHub özetini yeniler; servis kesintisinde mevcut veriyi korur. |
| `applicationFormContext` | Başvuru sayfası bağlamı. Herkese açıktır: ziyaretçi formu görür; giriş yapmışsa kendi başvurusu da gelir. |
| `reviewContext` | Değerlendirme ekranı: kriterler ve değerlendiricinin kendi verdiği puan/notlar (başkalarınınki bağımsızlık için gösterilmez). |

### `modules/application/github.ts`

| Fonksiyon | Açıklama |
|---|---|
| `fetchGithubSnapshot` | GitHub API ile herkese açık profil özeti. Kesinti/zaman aşımında null döner: sistem çalışmaya devam eder (kabul testi 21). |

### `modules/application/track.ts`

| Fonksiyon | Açıklama |
|---|---|
| `applicationIdFromTrackToken` | — |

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

### `modules/avatar/avatar.render.ts`

| Fonksiyon | Açıklama |
|---|---|
| `shade` | Hex rengi açar (amt > 0) veya koyulaştırır (amt < 0). |
| `renderAvatar` | — |

### `modules/avatar/avatar.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `levelFor` | Seviye: eşik dizisinde XP'nin geçtiği son indeks + 1. Saf fonksiyon (test edilir). |
| `computeProgress` | XP gerçek etkinliklerden türetilir (istemci XP yazamaz): katılım, takım, teslim edilen oyun, geçerli sertifika. |
| `getUnlocks` | — |
| `getMyAvatarState` | Oturumdaki kullanıcının avatarı, ilerlemesi ve kilit tablosu (stüdyo ve panel için). |
| `saveMyAvatar` | Kullanıcı yalnızca kendi avatarını kaydeder; kilitli parça seçimi sunucuda reddedilir. |
| `fallbackAvatar` | Avatarı olmayan kullanıcı için kimliğe göre sabit bir başlangıç karakteri (her yerde aynı görünür). |
| `avatarsFor` | Takım, liderlik tablosu vb. için toplu avatar okuma (yalnızca görünüm alanları, kişisel veri yok). |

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
| `budgetBoard` | Bütçe ekranı: kayıt listesi ve seçim listeleri (sponsor, takım, organizatör). |

### `modules/certificate/certificate.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `issueCertificates` | Koşula göre otomatik belge tanımlama: katılımcı → devam eşiği (+ ayara göre takım teslimi), eğitmen/yardımcı → onaylı eğitim, jüri → gönderilmiş değerlendirme, ödül → kazanan takım üyeleri. Var olan belge tekrar üretilmez. |
| `verifyCertificate` | Herkese açık doğrulama: yalnızca belge geçerliliği, ad ve etkinlik (başka kişisel veri yok). İptal edilen belge geçersizdir (kabul testi 22). |
| `revokeCertificate` | — |
| `myCertificates` | — |
| `certificatePdf` | Belge PDF'i: etkinlik şablonu (varsa) + doğrulama QR kodu. Sahibi veya organizatör indirebilir; iptal edilmiş belge üretilmez. |
| `renderPdf` | — |
| `eventCertificates` | Organizatör belge listesi: kişi adı, tür, seri ve iptal durumu. |
| `certificateTemplates` | Etkinliğin belge metinleri; özelleştirilmemişse varsayılan döner. |
| `saveCertificateTemplate` | Metin, indirilen tüm PDF'lere uygulanır; seri no ve doğrulama kaydı değişmez. |

### `modules/dashboard/dashboard.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `getParticipantDashboard` | Katılımcı paneli: yalnızca oturumdaki kullanıcının ve rolü olduğu etkinliğin verisi döner (IDOR yok). |

### `modules/event/event.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createEvent` | — |
| `updateEvent` | — |
| `updateSettings` | — |
| `setStatus` | — |
| `setPhases` | — |
| `createThemeVersion` | Her kayıt yeni bir tema sürümü oluşturur; eski sürümler değişmez (geçmiş temalar korunur). |
| `activateTheme` | — |
| `addFaq` | — |
| `addSponsor` | — |
| `removeFaq` | Alt kayıt silme: kaydın gerçekten o etkinliğe ait olduğu where koşuluyla doğrulanır (IDOR yok). |
| `removeSponsor` | — |
| `setSelectionCriteria` | Başvuru değerlendirme kriterleri ve ağırlıkları (Gereksinim 04, 20). Puanlama başladıktan sonra kriterler değiştirilemez: verilmiş puanların anlamı korunur. |
| `addFormField` | Etkinliğe özel ek başvuru alanı (dinamik form, Gereksinim 03). |
| `removeFormField` | — |
| `eventConfig` | Ayarlar ekranı: tema sürümleri, SSS, sponsorlar, kriterler, dinamik alanlar (yalnızca yöneticiler). |
| `getEventPage` | Herkese açık etkinlik sayfası. Taslak yalnızca yetkiliye görünür (ön izleme). previewVersion ile yetkili, henüz aktif olmayan tema sürümünü görebilir. |
| `listPublicEvents` | — |
| `listOpenApplicationEvents` | Başvurusu şu an açık, yayınlanmış etkinlikler (herkese açık; ana sayfa ve /basvuru için). |
| `parseSettings` | — |
| `managedEvents` | Kullanıcının yönetebildiği etkinlikler: sistem yöneticisi hepsini, organizatör yalnızca kendi etkinliklerini görür. |
| `eventForManage` | Yönetim ekranı için etkinlik (yetki yoksa bulunamadı gibi davranır; varlığı sızdırmaz). |

### `modules/faculty/faculty.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `listFaculties` | Fakülte/bölüm listesi başvuru formunda kullanılır; yalnızca sistem yöneticisi düzenler. |
| `addFaculty` | — |
| `addDepartment` | — |
| `removeDepartment` | Başvurularda kullanılan bölüm silinmez: geçmiş kayıtlar korunur. |
| `removeFaculty` | — |

### `modules/files/file-policy.ts`

| Fonksiyon | Açıklama |
|---|---|
| `sniffMime` | — |
| `hasDangerousPdfContent` | PDF içinde çalıştırılabilir içerik (JavaScript, program başlatma, gömülü dosya) reddedilir. Sıkıştırılmış sayfa/görsel akışları rastgele baytlardan oluştuğu için taranmaz (yanlış alarm verir); nesne taşıyan akışlar (ObjStm) açılıp taranır. Yalnızca "ilk sayfayı aç" diyen OpenAction zararsızdır. |
| `sanitizeFileName` | Kullanıcı dosya adı yalnızca gösterim için saklanır; depolama anahtarı rastgeledir. |

### `modules/files/files.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `storeValidatedFile` | Dosyayı türüne göre doğrular ve depoya yazar; veritabanı kaydını çağıran oluşturur (bkz. fileRecordData). |
| `uploadFile` | — |
| `readFileFor` | Dosya okuma: yetki yoksa varlığı da sızdırılmaz (NOT_FOUND). `cache` yanıtın önbellek politikasını belirler. |

### `modules/files/form-upload.ts`

| Fonksiyon | Açıklama |
|---|---|
| `uploadAll` | Formdaki dosyaları doğrulayıp saklar ve kimliklerini döner; dosya seçilmemişse boş dizi. |

### `modules/files/image.ts`

| Fonksiyon | Açıklama |
|---|---|
| `optimizeImage` | Yüklenen görseli yeniden kodlar: en fazla 1920 px, WebP. Yeniden kodlama konum (GPS) dahil tüm EXIF bilgisini ve dosyaya eklenmiş yabancı içeriği atar; yön bilgisi uygulanır. |

### `modules/files/upload.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `startUpload` | Parçalı yükleme başlatır. Girişsiz başvuran da transkript yükleyebildiği için oturum zorunlu değildir; ziyaretçi transkript boyutuyla ve IP başına istek sayısıyla sınırlanır. Dosya içeriği, form gönderilince `storeValidatedFile` içinde doğrulanır; o ana kadar hiçbir yerden okunamaz. |
| `putChunk` | — |
| `formFiles` | Form alanındaki dosyaları okur: doğrudan gönderilen dosya ya da önceden parçalı yüklenmiş dosyanın kimliği. |

### `modules/jam/game.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `saveGame` | — |
| `submitVersion` | Sürümlü teslim: her teslim yeni sürüm numarası alır, zaman damgası ve teslim eden kaydedilir. |
| `finalizeVersion` | Jüriye sunulacak sürüm kesinleştirilir; süre bitince takım değiştiremez. |
| `publishGame` | Organizatör onayı ile yayın; kesinleşmiş sürüm yoksa en son sürüm kesinleştirilir. |
| `getGamePage` | Kalıcı oyun sayfası: yayınlanmışsa herkese, değilse yalnızca takım ve organizatöre. |
| `listPublishedGames` | Herkese açık galeri: yalnızca yayınlanmış oyunlar, isteğe bağlı etkinlik/arama filtresi. |
| `eventGames` | Organizatör oyun listesi: teslim/kesinleşme/yayın durumu. |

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
| `eventTickets` | Destek talepleri (mentor çağrısı): organizatör ve eğitmenler görür; açık olanlar önce. |
| `myTicketQueue` | Eğitmenin görev aldığı etkinliklerdeki destek talepleri. |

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
| `juryQueue` | Jüri kuyruğu: jüri olduğu etkinliklerdeki kesinleşmiş oyunlar, kriterler ve yalnızca kendi değerlendirmeleri. |
| `juryCriteriaFor` | — |
| `addAwardCategory` | Çoklu ödül: etkinliğe yeni ödül kategorisi. |

### `modules/maintenance/jobs.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `runJobs` | Tüm zamanlanmış işler; hepsi yinelenebilir. Bir işin hatası diğerlerini durdurmaz. |
| `runDueJobs` | Site ziyaretiyle tetiklenir: barındırmanın günde bir çalışan cron'unu beklemeden, en çok 10 dakikada bir. Sıra veritabanı sayacıyla alınır; birden çok sunucu kopyasında da aynı aralıkta tek kopya çalıştırır. |

### `modules/maintenance/retention.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `purgeExpiredData` | Zamanlanmış temizlik: süresi dolan oturum, token ve hız sınırı sayaçları, yarım kalan yüklemeler ile sonuçlarının üzerinden bir yıl geçmiş arşiv etkinliklerinin transkript içerikleri silinir. Dosya kaydı (içeriksiz) kalır; aynı dosyayı kullanan güncel bir başvuru varsa dokunulmaz. |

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
| `videoFileIds` | Verilen dosyalardan video olanlar (oynatıcı mı görsel mi çizileceğini belirler). |
| `liveWall` | Büyük ekran canlı paylaşım duvarı: yalnızca herkese açık ve görünür son paylaşımlar. |
| `mediaFeed` | Galeri akışı: listPosts görünürlük kurallarını uygular; buna yorumlar (yalnızca ad), beğeni durumu, etiketler ve moderatör için açık şikâyet sayısı eklenir. E-posta vb. kişisel veri dönmez. |
| `mediaComposeContext` | Paylaşım formu için: kullanıcının üyesi olduğu etkinlikler, albümler ve etiketlenebilecek takımlar. |

### `modules/notify/mailer.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createMailer` | SMTP_URL yoksa: geliştirmede konsola özet düşülür (alıcı adresi loglanmaz), üretimde null döner ve kuyruk bekler. |

### `modules/notify/notifications.ts`

| Fonksiyon | Açıklama |
|---|---|
| `notifyUsers` | — |
| `notifyEventRole` | — |
| `myNotifications` | — |
| `unreadCount` | — |
| `markRead` | Yalnızca kendi bildirimini okundu işaretler (where içinde userId: IDOR yok). |

### `modules/notify/notify.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `outboxStatus` | Etkinliğin e-posta kuyruğu: sayılar ve son hatalar. Alıcı adresi maskelenir. |
| `retryFailedEmails` | — |
| `emailTemplates` | Etkinliğin düzenlenebilir e-posta şablonları; özelleştirilmemişse varsayılan metin döner. |
| `saveEmailTemplate` | — |
| `resetEmailTemplate` | — |

### `modules/notify/outbox-worker.ts`

| Fonksiyon | Açıklama |
|---|---|
| `processOutbox` | Kuyruktaki e-postaları gönderir. FOR UPDATE SKIP LOCKED: paralel worker'lar aynı e-postayı iki kez almaz. Hata: üstel geri çekilme ile yeniden denenir, 5 denemeden sonra FAILED (panelden yeniden kuyruğa alınabilir). |

### `modules/notify/templates.ts`

| Fonksiyon | Açıklama |
|---|---|
| `render` | {{alan}} yer tutucularını doldurur; HTML çıktısında değerler kaçışlanır. |

### `modules/play/play.ts`

| Fonksiyon | Açıklama |
|---|---|
| `signPlayToken` | — |
| `verifyPlayToken` | — |
| `safeEntryPath` | — |
| `assertPlayableBuild` | Teslim anında kontrol: paket açılabiliyor mu, kökünde (ya da tek klasöründe) index.html var mı? |
| `loadBuild` | — |

### `modules/report/audit-log.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `systemAuditLog` | Sistem geneli denetim kaydı: giriş, şifre ve rol işlemleri dahil. Yalnızca sistem yöneticisi. |

### `modules/report/report-pdf.ts`

| Fonksiyon | Açıklama |
|---|---|
| `eventReportPdf` | Etkinlik raporu (A4 PDF): panelle aynı verileri kullanır; yetkiyi eventDashboard kontrol eder. Kişisel veri içermez. |

### `modules/report/report.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `applicationFilter` | Rapor filtresi: geçersiz değer yok sayılır. Ekran, CSV ve PDF aynı filtreyi kullanır. |
| `eventDashboard` | Etkinlik paneli: başvuru dağılımları, tekrar başvuru, devam, eğitim saati, hakediş, teslim, jüri ilerlemesi. |
| `yearComparison` | Yıllar arası karşılaştırma: yönetici tüm etkinlikleri, organizatör yalnızca rapor yetkisi olduğu etkinlikleri görür. |
| `dashboardCsv` | — |
| `eventAuditLog` | Etkinliğin denetim kaydı (organizatör). Kayıtlarda kişisel veri tutulmaz; yalnızca kimin neyi ne zaman yaptığı. |

### `modules/team/creative.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `saveCreativeInputs` | Yaratıcı girdiler: tür ve sayıları etkinlik ayarından; Jam başlangıcına kadar düzenlenebilir. |
| `getCreativeInputs` | Görünürlük: kişi kendi girdisini her zaman görür; takımlar kurulduktan sonra yalnızca takım arkadaşları görür. Organizatör eksik takibi için görebilir. Diğer herkese kapalı. |
| `missingCreativeInputs` | Eksik girdi takibi: beklenen sayıdan az girdisi olan katılımcılar. |

### `modules/team/team-builder.ts`

| Fonksiyon | Açıklama |
|---|---|
| `teamFit` | — |
| `explainTeam` | Kural tabanlı "neden uyumlu" açıklaması. |
| `buildTeams` | — |

### `modules/team/team.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `previewTeams` | Ön izleme: kurallara göre dağıtım üretir ve geçmişe (uygulanmamış) kaydeder. |
| `applyGeneration` | Ön izlemeyi uygular: mevcut takımlar silinip yeniden kurulur (yalnızca Jam öncesi). |
| `moveMember` | Gerekçeli manuel değişiklik. |
| `removeParticipant` | Katılımcı ayrıldığında: takımdan çıkarılır ve etkinlik katılımcı rolü kaldırılır. Takım alanı yetkisi üyelikten türediği için erişim anında kesilir (kabul testi 12). |
| `assertTeamAccess` | Takım alanı erişimi: üye, organizatör veya etkinliğin eğitmenleri (destek için). |
| `updateTeamProfile` | — |
| `assignWorkspace` | Organizatör takıma çalışma alanı ayırır (boş bırakılırsa kaldırır); aynı alan iki takıma verilemez, takım bilgilendirilir. |
| `myTeam` | — |
| `generationHistory` | — |
| `myActiveTeamId` | Kullanıcının yayındaki etkinlikteki takımı (yoksa null). Hedef kullanıcı istemciden alınmaz. |
| `teamBoard` | Organizatör takım ekranı: takımlar, üyeler ve son (uygulanmamış) ön izleme; isimler yalnızca yetkiliye. |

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
| `setFeeRate` | Tarife değişikliği yeni kayıt olarak eklenir; geçmiş tarifeler ve onaylı hakedişler değişmez. |
| `resolveRate` | En özel tarife kazanır: kişi+eğitim > kişi > eğitim > etkinlik varsayılanı; her grupta en güncel. |
| `approveDuration` | Organizatör gerçekleşen süreyi onaylar; her eğitmen için hakediş o anki tarifeyle hesaplanıp sabitlenir. |
| `correctPayout` | Süre düzeltmesi: ödenmiş hakediş değiştirilemez; her düzeltme eski/yeni değer ve gerekçeyle kaydedilir. |
| `setPayoutStatus` | — |
| `myPayouts` | Eğitmen yalnızca kendi hakedişlerini görür (kabul testi 18). |
| `getPayout` | — |
| `payoutReport` | Kişi bazında toplam süre/hakediş ve etkinlik toplam eğitim maliyeti. |
| `payoutReportCsv` | — |
| `payoutBoard` | Hakediş ekranı (organizatör): tarifeler, süre onayı bekleyen oturumlar ve tüm hakedişler düzeltme geçmişiyle. |

### `modules/training/training.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `createSession` | — |
| `updateSession` | Program değişikliği katılımcılara ve eğitmenlere bildirilir. |
| `schedule` | — |
| `addMaterial` | — |
| `removeMaterial` | — |
| `materials` | — |
| `askQuestion` | — |
| `answerQuestion` | — |
| `submitFeedback` | — |
| `mySessions` | Eğitmen/yardımcının görevli olduğu oturumlar (yalnızca kendisi). |
| `sessionRoster` | Yoklama ekranı: oturum, katılımcı listesi ve mevcut durumları. Yetki: organizatör veya oturum görevlisi. |
| `eventStaff` | Oturuma atanabilecek eğitim görevlileri (organizatör ekranı). |
| `campView` | Katılımcının kamp görünümü: etkinlik programı, materyaller, soru-cevap, kendi yoklama ve değerlendirmesi. Yalnızca katılımcı olduğu etkinlik; başkasının yoklaması/puanı dönmez, soru soranların yalnızca adı görünür. |
| `sessionInsights` | Eğitmen oturum ekranı: materyaller, sorular ve değerlendirme özeti (isimsiz). |

### `modules/users/users.service.ts`

| Fonksiyon | Açıklama |
|---|---|
| `assignRole` | — |
| `revokeRole` | Roller her istekte veritabanından okunur; bu yüzden kaldırılan rolün yetkisi anında düşer (kabul testi 12). |
| `eventTeam` | Etkinliğin görevli ekibi (yönetim ekranı). |
| `inviteStaff` | Organizatör e-posta ile ekip üyesi ekler. Hesabı yoksa şifresiz hesap açılır ve aktivasyon bağlantısı gider; şifreyi yalnızca e-postanın sahibi belirler. Var olan hesabın adı değiştirilmez. |
| `removeStaff` | Ekipten çıkarma: etkinliğin son organizatörü kaldırılamaz (etkinlik yönetimsiz kalmaz). |
| `setUserActive` | — |
| `updateOwnProfile` | Kullanıcı yalnızca kendi profilini düzenler (IDOR yok: hedef id istemciden alınmaz). |
| `listUsers` | Yönetici kullanıcı listesi: arama + sayfalama; şifre özeti vb. hassas alanlar seçilmez. |
