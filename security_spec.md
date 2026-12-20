# Security Specification — Aplikasi Laporan Tim K3 Guardika K3

## 1. Data Invariants
1. **Identity Integrity**: Every report (`inspections`, `incidents`, `activities`, `ppe_infrastructures`) and custom `master_records` entry MUST record `createdBy == request.auth.uid` on creation and keep `createdBy` and `createdAt` immutable on update.
2. **Verified Email Mandate**: All read and write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Bootstrapped Admin & Team RBAC**: Only verified `saputraradityadwi93@gmail.com` or UIDs explicitly listed in `/admins/{uid}` possess admin privileges (`isAdmin()`). Cross-unit reading (`list`/`get` across all records) is limited to `isAdmin()` or UIDs registered in `/team_members/{uid}`; general authenticated users can only read and list their own records (`resource.data.createdBy == request.auth.uid`).
4. **PII Isolation**: `/users/{userId}` contains user email and display name and is strictly readable only by the owner (`request.auth.uid == userId`) or `isAdmin()`.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` (server timestamp) on creation; `updatedAt` must equal `request.time` on update.
6. **Terminal Status Lock**: Once `statusTL == 'Closed'`, non-admin users cannot mutate the report; only `isAdmin()` may reopen or adjust a closed record.
7. **Schema & Payload Bounds**: Every string field enforces `.size()` limits, document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and `hasilChecklist` is bounded to `1..40` map entries.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Creating an inspection without `request.auth`.
2. **Unverified Email Admin Spoof**: Sending `email: 'saputraradityadwi93@gmail.com'` with `email_verified: false`.
3. **Identity Spoofing**: Authenticated user `uid_A` creating an incident with `createdBy: 'uid_B'`.
4. **Shadow Field Injection**: Creating an inspection with an extra undocumented field `isApprovedByAdmin: true`.
5. **ID Poisoning**: Creating `/inspections/{id}` with a 200-character or invalid-character ID (`bad/id$$`).
6. **Privilege Escalation on Profile**: User creating/updating `/users/{uid}` with extra field `role: 'admin'`.
7. **Cross-User PII Read**: User `uid_A` attempting `get` or `list` on `/users/uid_B`.
8. **Client Timestamp Forgery**: Creating a report with client-supplied `createdAt` instead of server `request.time`.
9. **Immutable Field Tampering**: Updating an existing incident to change `createdBy` or `createdAt`.
10. **Terminal State Bypass**: Non-admin attempting to edit an incident whose `statusTL` is already `'Closed'`.
11. **Unbounded Array / Type Poisoning**: Creating an inspection with `hasilChecklist: []` or `hasilChecklist: ["invalid"]` or `> 40` entries.
12. **Unauthorized Master Data Mutation**: Non-admin attempting to create or delete `/master_records/{id}` or `/team_members/{id}`.
