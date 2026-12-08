# Yetki matrisi

`src/lib/authz.ts` içindeki `ROLE_PERMISSIONS` tablosundan üretilir. SYSTEM_ADMIN global; diğer roller etkinlik bazlıdır (RoleAssignment.eventId).
Kaynak sahipliği (ör. eğitmen yalnız kendi hakedişi, jüri yalnız kendi puanı) servis katmanında ayrıca kontrol edilir.

| İzin | SYSTEM_ADMIN | ORGANIZER | INSTRUCTOR | ASSISTANT_INSTRUCTOR | JURY | PARTICIPANT | APPLICANT |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| `application.review` | ✓ | ✓ |  |  |  |  |  |
| `attendance.manage` | ✓ | ✓ | ✓ |  |  |  |  |
| `budget.manage` | ✓ | ✓ |  |  |  |  |  |
| `event.create` | ✓ |  |  |  |  |  |  |
| `event.manage` | ✓ | ✓ |  |  |  |  |  |
| `event.view_private` | ✓ | ✓ |  |  |  |  |  |
| `game.submit` |  |  |  |  |  | ✓ |  |
| `jam.participate` |  |  |  |  |  | ✓ |  |
| `jury.evaluate` |  |  |  |  | ✓ |  |  |
| `media.moderate` | ✓ | ✓ |  |  |  |  |  |
| `payout.manage` | ✓ | ✓ |  |  |  |  |  |
| `report.view` | ✓ | ✓ |  |  |  |  |  |
| `system.manage` | ✓ |  |  |  |  |  |  |
| `team.manage` | ✓ | ✓ |  |  |  |  |  |
| `training.manage` | ✓ | ✓ |  |  |  |  |  |
| `training.teach` |  |  | ✓ | ✓ |  |  |  |
| `user.manage` | ✓ |  |  |  |  |  |  |
