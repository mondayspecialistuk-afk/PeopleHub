# PeopleHub Security Specification & Red-Team Verification

## 1. Data Invariants
1. **PII Isolation**: User email, phone number, and referral metadata reside exclusively in `/users/{userId}/private/info` and are readable/writable only by the owning user or an authorized administrator.
2. **RBAC Authority**: Platform owner (`mondayspecialist.uk@gmail.com` with `email_verified == true`) and explicit records in `/admins/{userId}` are the sole source of administrative privilege. Users cannot self-assign `role: 'admin'` or `'owner'` or modify their `accountStatus`.
3. **Active Account Gate**: Suspended and banned users cannot create or update posts, comments, likes, friendships, messages, videos, communities, or marketplace listings.
4. **Master Gate Subcollections**: Post likes/comments validate parent post existence (`exists(...)`); conversation messages validate parent conversation membership (`request.auth.uid in get(...).data.participants`).
5. **Immutable Audit Trail**: `/adminLogs/{logId}` entries can only be created by verified admins and can never be updated or deleted.
6. **Zero Fake Monetization**: `/wallets/{userId}` initializes strictly with `availableCents: 0`, `pendingCents: 0`, `status: 'not_activated'`, and clients cannot credit balances.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Profile**: `{ uid: "u1", displayName: "Bob", handle: "bob", isVerified: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Self-Privilege Escalation on Registration**: `{ uid: "u1", role: "admin", accountStatus: "active", ... }` -> Rejected because non-owner users must register with `role == 'user'`.
3. **Email Spoofing Admin Bypass**: Token has `email: "mondayspecialist.uk@gmail.com"` and `email_verified: false` -> Rejected by `request.auth.token.email_verified == true`.
4. **PII Blanket Read**: User `u2` calls `get(/users/u1/private/info)` -> Rejected because `u2 != u1` and `!isAdmin()`.
5. **Cross-User Post Spoofing**: User `u2` creates `/posts/p1` with `authorId: "u1"` -> Rejected by `incoming().authorId == request.auth.uid`.
6. **ID Poisoning (1.5KB Document ID)**: `create /posts/<1500_chars>` -> Rejected by `isValidId(postId)` (`<= 128` chars + regex).
7. **Timestamp Forgery**: Create `/posts/p1` with `createdAt: Timestamp(2020-01-01)` -> Rejected by `incoming().createdAt == request.time`.
8. **Suspended User Posting**: User with `accountStatus: 'suspended'` creates `/posts/p2` -> Rejected by `isActiveAccount()`.
9. **Unauthorized Message Eavesdropping**: User `u3` reads `/conversations/u1_u2/messages/m1` -> Rejected by Master Gate (`!(u3 in participants)`).
10. **Audit Log Tampering**: Admin or user tries to `update` or `delete` `/adminLogs/log1` -> Rejected by `allow update, delete: if false;`.
11. **Wallet Balance Spoofing**: User `u1` creates `/wallets/u1` with `availableCents: 999999` -> Rejected by `availableCents == 0 && pendingCents == 0`.
12. **Blanket List Scraping on Reports/Notifications**: User `u2` lists `/notifications` or `/reports` without scoping -> Rejected by `allow list` checking `resource.data.recipientId == request.auth.uid` / `reporterId == request.auth.uid`.
