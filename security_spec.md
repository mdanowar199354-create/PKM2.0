# Madrasa Portal Security Specification

## 1. Data Invariants
1. All school records live under `/schools/{schoolId}/...` and require an authenticated, email-verified user who is either the `ownerId` of the school or has an active document at `/schools/{schoolId}/members/{uid}`.
2. `/users/{uid}` is strictly isolated to `request.auth.uid == uid` (no cross-user PII reads or blanket listings).
3. Only `ADMIN` members or the school `ownerId` can modify `/schools/{schoolId}`, `/schools/{schoolId}/settings/{settingId}`, `/schools/{schoolId}/members/{uid}`, `/schools/{schoolId}/joinRequests/{uid}`, or delete students/exams/payments.
4. A teacher joining via `/schoolCodes/{code}` can only create their own `/schools/{schoolId}/joinRequests/{request.auth.uid}` with `status: 'PENDING'`. They cannot self-assign `role: 'ADMIN'` or approve their own request.
5. `ownerId` and `createdAt` fields are immutable on update.
6. All strings are bounded with `.size()` checks, IDs match `^[a-zA-Z0-9_\-]+$`, lists are strictly bounded (`subjects.size() <= 20`), and timestamps use `request.time`.

## 2. Dirty Dozen Attack Payloads (must return PERMISSION_DENIED)
1. Unauthenticated read on `/schools/s1/students/st1`.
2. Verified non-member reading `/schools/s1/students/st1` (PII phone/address isolation).
3. Teacher self-escalating `/schools/s1/members/{uid}` `role` from `'TEACHER'` to `'ADMIN'`.
4. User writing another user's `/users/otherUid` profile.
5. Shadow field injection on Student create: `{ ..., isAdmin: true }`.
6. Unverified email (`email_verified: false`) writing `/schools/s1`.
7. Modifying `ownerId` on `/schools/s1` during update.
8. Creating `/schools/s1/joinRequests/{uid}` with `status: 'APPROVED'`.
9. Injecting a 2KB invalid ID string into `{studentId}`.
10. Creating `/schools/s1/exams/e1` with `subjects` array of size 50.
11. Submitting negative fee amount `-500` on `/schools/s1/payments/p1`.
12. Creating `/schools/s1/notices/n1` with client-spoofed `createdAt` timestamp instead of `request.time`.
