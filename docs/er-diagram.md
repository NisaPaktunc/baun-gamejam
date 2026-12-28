# ER Diyagramı

Otomatik üretilir: `node scripts/erd.mjs > docs/er-diagram.md`

```mermaid
erDiagram
  User {
    String id PK
    String email UK
    DateTime emailVerifiedAt "nullable"
    String passwordHash "nullable"
    String fullName
    String phone "nullable"
    String avatarFileId FK "nullable"
    String bio "nullable"
    Boolean isActive
    Boolean mustChangePassword
    Int failedLoginCount
    DateTime lockedUntil "nullable"
    DateTime createdAt
    DateTime updatedAt
  }
  User ||--o{ RoleAssignment : "user"
  Event ||--o{ RoleAssignment : "event"
  RoleAssignment {
    String id PK
    String userId FK
    Role role
    String eventId FK "nullable"
    DateTime createdAt
  }
  User ||--o{ Session : "user"
  Session {
    String id PK
    String userId FK
    String tokenHash UK
    DateTime expiresAt
    DateTime revokedAt "nullable"
    String ip "nullable"
    String userAgent "nullable"
    DateTime createdAt
    DateTime lastSeenAt
  }
  User ||--o{ OneTimeToken : "user"
  OneTimeToken {
    String id PK
    String userId FK
    TokenType type
    String tokenHash UK
    DateTime expiresAt
    DateTime usedAt "nullable"
    DateTime createdAt
  }
  AuditLog {
    String id PK
    String actorId FK "nullable"
    String eventId FK "nullable"
    String action
    String entity
    String entityId FK "nullable"
    Json meta "nullable"
    String ip "nullable"
    DateTime createdAt
  }
  User ||--o{ FileObject : "owner"
  FileObject {
    String id PK
    String ownerId FK
    FileVisibility visibility
    String storageKey UK
    String originalName
    String mime
    Int size
    String sha256
    DateTime createdAt
  }
  Event ||--o{ Event : "copiedFrom"
  Event {
    String id PK
    String slug UK
    String name
    Int year
    String description
    String location "nullable"
    String contact "nullable"
    String rules "nullable"
    EventStatus status
    Json settings
    String copiedFromId FK "nullable"
    DateTime createdAt
    DateTime updatedAt
  }
  Event ||--o{ EventPhase : "event"
  EventPhase {
    String id PK
    String eventId FK
    PhaseType type
    DateTime startsAt
    DateTime endsAt
  }
  Event ||--o{ EventTheme : "event"
  EventTheme {
    String id PK
    String eventId FK
    Int version
    Boolean isActive
    String logoFileId FK "nullable"
    String coverFileId FK "nullable"
    String bgFileId FK "nullable"
    String primaryColor
    String secondaryColor
    String fontFamily
    Json layout
    DateTime createdAt
  }
  Event ||--o{ FaqItem : "event"
  FaqItem {
    String id PK
    String eventId FK
    String question
    String answer
    Int order
  }
  Event ||--o{ Sponsor : "event"
  Sponsor {
    String id PK
    String eventId FK
    String name
    String logoFileId FK "nullable"
    String url "nullable"
    String category
    Decimal cashAmount "nullable"
    String inKindNote "nullable"
  }
  Faculty {
    String id PK
    String name UK
  }
  Faculty ||--o{ Department : "faculty"
  Department {
    String id PK
    String facultyId FK
    String name
  }
  Event ||--o{ ApplicationFormField : "event"
  ApplicationFormField {
    String id PK
    String eventId FK
    String key
    String label
    FieldType type
    Boolean required
    Json options "nullable"
    Int order
  }
  Event ||--o{ Application : "event"
  User ||--o{ Application : "user"
  Department ||--o{ Application : "department"
  Application {
    String id PK
    String eventId FK
    String userId FK
    String studentNo
    String fullName
    String phone
    String email
    String departmentId FK
    Int grade
    Decimal gpa
    Category category
    Boolean flexibleRole
    SkillLevel skillLevel "nullable"
    String primaryArchetype "nullable"
    String secondaryArchetype "nullable"
    DateTime teamFitConsentAt "nullable"
    String transcriptFileId FK
    String githubUrl "nullable"
    String portfolioUrl "nullable"
    String experience "nullable"
    String technologies "nullable"
    String motivation "nullable"
    Json extra "nullable"
    ApplicationStatus status
    Boolean isReserve
    Decimal finalScore "nullable"
    Boolean manualOverride
    String decisionNote "nullable"
    Json githubSnapshot "nullable"
    Int version
    DateTime submittedAt
    DateTime updatedAt
  }
  Event ||--o{ SelectionCriterion : "event"
  SelectionCriterion {
    String id PK
    String eventId FK
    String name
    Decimal weight
    Int maxScore
    Int order
  }
  Application ||--o{ ApplicationScore : "application"
  SelectionCriterion ||--o{ ApplicationScore : "criterion"
  ApplicationScore {
    String id PK
    String applicationId FK
    String criterionId FK
    String reviewerId FK
    Decimal score
    DateTime updatedAt
  }
  Application ||--o{ ReviewerNote : "application"
  ReviewerNote {
    String id PK
    String applicationId FK
    String reviewerId FK
    String note
    DateTime updatedAt
  }
  Application ||--o{ Invitation : "application"
  Invitation {
    String id PK
    String applicationId UK
    DateTime deadline
    InvitationStatus status
    DateTime respondedAt "nullable"
    DateTime createdAt
  }
  EmailOutbox {
    String id PK
    String eventId FK "nullable"
    String toEmail
    String templateKey
    Json payload
    OutboxStatus status
    Int attempts
    String lastError "nullable"
    DateTime sendAfter
    DateTime sentAt "nullable"
    DateTime createdAt
  }
  Event ||--o{ EmailTemplate : "event"
  EmailTemplate {
    String id PK
    String eventId FK "nullable"
    String key
    String subject
    String body
  }
  Event ||--o{ Announcement : "event"
  Announcement {
    String id PK
    String eventId FK "nullable"
    String title
    String body
    Role_list audience
    Boolean sendEmail
    DateTime publishAt
    DateTime deliveredAt "nullable"
    String createdById FK
    DateTime createdAt
  }
  User ||--o{ Notification : "user"
  Notification {
    String id PK
    String userId FK
    String type
    String title
    String body
    String link "nullable"
    DateTime readAt "nullable"
    DateTime createdAt
  }
  Event ||--o{ TrainingSession : "event"
  TrainingSession {
    String id PK
    String eventId FK
    String title
    String description "nullable"
    String location
    DateTime startsAt
    Int plannedMinutes
    Int actualMinutes "nullable"
    DateTime approvedAt "nullable"
    String approvedById FK "nullable"
    DateTime createdAt
    DateTime updatedAt
  }
  TrainingSession ||--o{ TrainingStaff : "session"
  TrainingStaff {
    String id PK
    String sessionId FK
    String userId FK
    StaffRole role
  }
  TrainingSession ||--o{ TrainingMaterial : "session"
  TrainingMaterial {
    String id PK
    String sessionId FK
    String uploaderId FK
    String title
    String kind
    String fileId FK "nullable"
    String url "nullable"
    DateTime createdAt
  }
  TrainingSession ||--o{ TrainingQuestion : "session"
  TrainingQuestion {
    String id PK
    String sessionId FK
    String askerId FK
    String body
    String answer "nullable"
    String answeredById FK "nullable"
    DateTime answeredAt "nullable"
    DateTime createdAt
  }
  TrainingSession ||--o{ TrainingFeedback : "session"
  TrainingFeedback {
    String id PK
    String sessionId FK
    String userId FK
    Int rating
    String comment "nullable"
  }
  Event ||--o{ FeeRate : "event"
  FeeRate {
    String id PK
    String eventId FK
    StaffRole staffRole
    String userId FK "nullable"
    String sessionId FK "nullable"
    Decimal hourlyRate
    DateTime validFrom
  }
  TrainingSession ||--o{ Payout : "session"
  User ||--o{ Payout : "user"
  Payout {
    String id PK
    String sessionId FK
    String userId FK
    StaffRole staffRole
    Int approvedMinutes
    Decimal rateSnapshot
    Decimal amount
    PayoutStatus status
    DateTime paidAt "nullable"
    String paymentNote "nullable"
    DateTime createdAt
  }
  Payout ||--o{ PayoutAdjustment : "payout"
  PayoutAdjustment {
    String id PK
    String payoutId FK
    Int oldMinutes
    Int newMinutes
    Decimal oldAmount
    Decimal newAmount
    String reason
    String byId FK
    DateTime createdAt
  }
  TrainingSession ||--o{ AttendanceCode : "session"
  AttendanceCode {
    String id PK
    String sessionId FK
    String codeHash UK
    DateTime expiresAt
    String createdById FK
    DateTime createdAt
  }
  TrainingSession ||--o{ Attendance : "session"
  User ||--o{ Attendance : "user"
  Attendance {
    String id PK
    String sessionId FK
    String userId FK
    AttendanceStatus status
    String method
    DateTime recordedAt
  }
  Attendance ||--o{ AttendanceChange : "attendance"
  AttendanceChange {
    String id PK
    String attendanceId FK
    AttendanceStatus oldStatus
    AttendanceStatus newStatus
    String reason "nullable"
    String byId FK
    DateTime createdAt
  }
  Event ||--o{ CreativeInput : "event"
  CreativeInput {
    String id PK
    String eventId FK
    String userId FK
    String kind
    Int index
    String value
    DateTime updatedAt
  }
  Event ||--o{ Team : "event"
  Team {
    String id PK
    String eventId FK
    String name
    String logoFileId FK "nullable"
    String profile "nullable"
    String repoUrl "nullable"
    String workspace "nullable"
    DateTime createdAt
  }
  Team ||--o{ TeamMember : "team"
  User ||--o{ TeamMember : "user"
  TeamMember {
    String id PK
    String teamId FK
    String eventId FK
    String userId FK
    Category category
    DateTime joinedAt
  }
  Event ||--o{ TeamGeneration : "event"
  TeamGeneration {
    String id PK
    String eventId FK
    String seed
    Json snapshot
    Json insights "nullable"
    Boolean applied
    String reason "nullable"
    String createdById FK
    DateTime createdAt
  }
  Event ||--o{ JamTheme : "event"
  JamTheme {
    String id PK
    String eventId UK
    String theme
    DateTime revealAt
    DateTime submissionEnd
    DateTime extendedUntil "nullable"
  }
  Team ||--o{ TeamTask : "team"
  TeamTask {
    String id PK
    String teamId FK
    String title
    String assigneeId FK "nullable"
    TaskStatus status
    DateTime createdAt
  }
  Team ||--o{ Devlog : "team"
  Devlog {
    String id PK
    String teamId FK
    String authorId FK
    String body
    DateTime createdAt
  }
  Team ||--o{ SupportTicket : "team"
  SupportTicket {
    String id PK
    String teamId FK
    String openerId FK
    String body
    TicketStatus status
    String assigneeId FK "nullable"
    DateTime createdAt
    DateTime updatedAt
  }
  Event ||--o{ Game : "event"
  Team ||--o{ Game : "team"
  GameVersion ||--o{ Game : "finalVersion"
  Game {
    String id PK
    String eventId FK
    String teamId UK
    String slug UK
    String title
    String description
    String genre
    String engine
    String technologies "nullable"
    String playInstructions "nullable"
    String coverFileId FK "nullable"
    String videoUrl "nullable"
    String repoUrl "nullable"
    String downloadUrl "nullable"
    String finalVersionId UK "nullable"
    Boolean isPublished
    DateTime publishedAt "nullable"
    DateTime createdAt
  }
  Game ||--o{ GameVersion : "game"
  GameVersion {
    String id PK
    String gameId FK
    Int version
    String buildFileId FK "nullable"
    Boolean isHtml5
    String notes "nullable"
    String submittedById FK
    DateTime submittedAt
  }
  Game ||--o{ GameScreenshot : "game"
  GameScreenshot {
    String id PK
    String gameId FK
    String fileId FK
    Int order
  }
  Game ||--o{ GameCredit : "game"
  GameCredit {
    String id PK
    String gameId FK
    String userId FK
    String role
  }
  Event ||--o{ JuryCriterion : "event"
  JuryCriterion {
    String id PK
    String eventId FK
    String name
    Decimal weight
    Int minScore
    Int maxScore
    Int order
  }
  Game ||--o{ JuryEvaluation : "game"
  JuryEvaluation {
    String id PK
    String gameId FK
    String juryId FK
    EvaluationStatus status
    String feedback "nullable"
    DateTime submittedAt "nullable"
    DateTime updatedAt
  }
  JuryEvaluation ||--o{ JuryScore : "evaluation"
  JuryCriterion ||--o{ JuryScore : "criterion"
  JuryScore {
    String id PK
    String evaluationId FK
    String criterionId FK
    Decimal score
  }
  Event ||--o{ AwardCategory : "event"
  AwardCategory {
    String id PK
    String eventId FK
    String name
    Int order
  }
  AwardCategory ||--o{ Award : "category"
  Game ||--o{ Award : "game"
  Award {
    String id PK
    String categoryId FK
    String gameId FK
    Int rank
  }
  Event ||--o{ PublicVote : "event"
  Game ||--o{ PublicVote : "game"
  PublicVote {
    String id PK
    String eventId FK
    String gameId FK
    String voterId FK
    String ipHash
    DateTime createdAt
  }
  Event ||--o{ Album : "event"
  Album {
    String id PK
    String eventId FK
    String title
  }
  Event ||--o{ MediaPost : "event"
  Album ||--o{ MediaPost : "album"
  MediaPost {
    String id PK
    String eventId FK
    String albumId FK "nullable"
    String authorId FK
    String fileId FK
    String caption "nullable"
    MediaVisibility visibility
    ModerationStatus status
    DateTime createdAt
  }
  MediaPost ||--o{ MediaLike : "post"
  MediaLike {
    String id PK
    String postId FK
    String userId FK
  }
  MediaPost ||--o{ MediaComment : "post"
  MediaComment {
    String id PK
    String postId FK
    String authorId FK
    String body
    ModerationStatus status
    DateTime createdAt
  }
  MediaPost ||--o{ MediaTag : "post"
  MediaTag {
    String id PK
    String postId FK
    String userId FK "nullable"
    String teamId FK "nullable"
  }
  MediaPost ||--o{ MediaReport : "post"
  MediaReport {
    String id PK
    String postId FK
    String reporterId FK
    String reason
    DateTime resolvedAt "nullable"
    DateTime createdAt
  }
  Event ||--o{ CertificateTemplate : "event"
  CertificateTemplate {
    String id PK
    String eventId FK
    CertificateType type
    String title
    String body
    String bgFileId FK "nullable"
  }
  Event ||--o{ Certificate : "event"
  User ||--o{ Certificate : "user"
  Certificate {
    String id PK
    String eventId FK
    String userId FK
    CertificateType type
    String serial UK
    String detail "nullable"
    DateTime issuedAt
    DateTime revokedAt "nullable"
    String revokeReason "nullable"
  }
  Event ||--o{ BudgetEntry : "event"
  Sponsor ||--o{ BudgetEntry : "sponsor"
  BudgetEntry {
    String id PK
    String eventId FK
    BudgetType type
    String category
    Decimal amount
    DateTime date
    String note "nullable"
    String sponsorId FK "nullable"
  }
  Event ||--o{ InventoryItem : "event"
  InventoryItem {
    String id PK
    String eventId FK
    String name
    Int quantity
    String assignedTeamId FK "nullable"
    String location "nullable"
  }
  Event ||--o{ OrganizerTask : "event"
  OrganizerTask {
    String id PK
    String eventId FK
    String title
    String assigneeId FK
    TaskStatus status
    DateTime dueAt "nullable"
  }
  Event ||--o{ MealPlan : "event"
  MealPlan {
    String id PK
    String eventId FK
    DateTime date
    String meal
    Int headcount
    String note "nullable"
  }
  RateLimitBucket {
    String key PK
    Int count
    DateTime resetAt
  }
  User ||--o{ Avatar : "user"
  Avatar {
    String userId PK
    String name
    String base
    String skin
    String hair
    String hairColor
    String eyes
    String brows
    String top
    String topColor
    String bottom
    String bottomColor
    String shoes
    String accessory
    String accessoryColor
    DateTime updatedAt
  }
  CosmeticUnlock {
    String itemKey PK
    Int requiredLevel
  }
  ProgressionConfig {
    Int id PK
    Int xpPerAttendance
    Int xpPerTeam
    Int xpPerGame
    Int xpPerCertificate
    Int_list levelThresholds
    Json titles
  }
  StoredBlob {
    String key PK
    Bytes data
    DateTime createdAt
  }
  User ||--o{ PendingUpload : "user"
  PendingUpload {
    String id PK
    String userId FK "nullable"
    String name
    Int size
    DateTime expiresAt
    DateTime createdAt
  }
  PendingUpload ||--o{ UploadChunk : "upload"
  UploadChunk {
    String uploadId FK
    Int index
    Bytes data
  }
```
