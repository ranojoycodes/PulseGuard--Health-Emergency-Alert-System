# PulseGuard Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner-Only PII Isolation**: Patient `users/{userId}`, `profile`, `contacts`, and `readings` documents are strictly readable and writable only by `request.auth.uid == userId` (or verified admin). Unrelated patients and clinics cannot query or read another user's private collections.
2. **Self-Role Escalation Prevention**: A user creating `users/{userId}` can only initialize `role: "patient"` and cannot mutate `role` on update.
3. **Clinic-Scoped Alert Visibility**: `alerts/{alertId}` can only be read (`get`/`list`) or accepted (`update`) by the owning patient (`patientUid == request.auth.uid`) or clinic staff listed in `assignedStaffUids` (or verified admin). Unassigned clinics receive `PERMISSION_DENIED`.
4. **Terminal State Locking**: Once an alert reaches `resolved` or `cancelled`, no further client updates are permitted.
5. **Temporal Integrity**: `createdAt`, `updatedAt`, `acceptedAt`, and `resolvedAt` must match `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Alert Create**: `auth: null`, `create /alerts/a1` -> `PERMISSION_DENIED`
2. **Identity Spoofing on Alert**: `auth.uid: "attacker"`, payload `{ patientUid: "victim", ... }` -> `PERMISSION_DENIED`
3. **Shadow Field Injection on User**: `update /users/u1` with `{ displayName: "Bob", role: "clinic_staff" }` -> `PERMISSION_DENIED`
4. **Ghost Field on Alert**: `create /alerts/a1` with extra key `{ adminOverride: true }` -> `PERMISSION_DENIED`
5. **Cross-Patient Reading Read**: `auth.uid: "other"`, `get /users/victim/readings/r1` -> `PERMISSION_DENIED`
6. **Unassigned Clinic Alert Read**: `auth.uid: "unassignedClinicStaff"`, `get /alerts/a1` -> `PERMISSION_DENIED`
7. **Unassigned Clinic Alert Accept**: `auth.uid: "unassignedClinicStaff"`, `update /alerts/a1 { status: "accepted" }` -> `PERMISSION_DENIED`
8. **Client-Forged Timestamp**: `create /alerts/a1` with `createdAt: "2020-01-01T00:00:00Z"` instead of server timestamp -> `PERMISSION_DENIED`
9. **Terminal Alert Reopen**: `update /alerts/resolvedAlert { status: "active" }` -> `PERMISSION_DENIED`
10. **Oversized ID Poisoning**: `get /alerts/<200-char-string>` -> `PERMISSION_DENIED`
11. **Unverified Admin Email Spoof**: `auth.token.email: "chatterjeeranojoy01@gmail.com"`, `email_verified: false` -> `PERMISSION_DENIED`
12. **Blanket List Query on Users**: `list /users` as signed-in user -> `PERMISSION_DENIED`
