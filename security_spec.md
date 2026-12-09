# BCAS ScheduleHub — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. No unauthenticated user may read or write any collection in Firestore.
2. All writes require `request.auth.token.email_verified == true`.
3. Only a verified Admin (`sof23b215@uovt.ac.lk` or active `users/{uid}` with `role == 'admin'`) may manage `users` roles, `user_invites`, `modules`, `system_settings`, `backup_history`, or read `audit_logs`.
4. Users cannot self-escalate their own `role` or `canGenerateReports` during profile creation or update; non-bootstrapped self-registration must match a valid `user_invites` document or default to `role: 'pending'`.
5. A `late_arrivals` record cannot exist without referencing an existing `lecturers/{lecturerId}` and `departments/{departmentId}` document (`exists()` check on create).
6. `lateMinutes` must be an integer `>= 0` and `<= 720`, and all timestamps (`createdAt`, `updatedAt`, `timestamp`) must equal `request.time`.
7. `audit_logs` are append-only: no user (not even Admin) may update or delete an existing audit log document.
8. PII (`email` in `users` and `user_invites`) is readable only by the owning user or an Admin.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated List**: Anonymous read on `/late_arrivals` -> `PERMISSION_DENIED`.
2. **Self-Role Escalation**: Non-admin user creates `/users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
3. **Update-Gap Role Tampering**: `edit_only` user updates own `/users/{uid}` changing `role` to `"admin"` -> `PERMISSION_DENIED`.
4. **Unverified Email Spoof**: Token with `email: "sof23b215@uovt.ac.lk"` and `email_verified: false` attempts admin write -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: Create `/late_arrivals/{id}` with extra field `approvedBypass: true` -> `PERMISSION_DENIED`.
6. **Value Poisoning**: Update `/late_arrivals/{id}` setting `lateMinutes` to `"999"` (string) or `-10` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Create `/departments/{2000_char_id}` or `/lecturers/invalid$id` -> `PERMISSION_DENIED`.
8. **Orphaned Late Arrival**: Create `/late_arrivals/{id}` referencing non-existent `lecturerId: "FAKE_LEC"` -> `PERMISSION_DENIED`.
9. **Unauthorized Delete**: `edit_only` user attempts to delete `/late_arrivals/{id}` -> `PERMISSION_DENIED`.
10. **View-Only Write**: `view_only` user attempts to create `/late_arrivals/{id}` or `/lecturers/{id}` -> `PERMISSION_DENIED`.
11. **Audit Log Tampering**: Admin or user attempts to `update` or `delete` `/audit_logs/{logId}` -> `PERMISSION_DENIED`.
12. **PII Blanket Read**: `view_only` user attempts `list` or `get` on `/users` or `/user_invites` for another user's email -> `PERMISSION_DENIED`.
