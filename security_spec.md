# Harborline CRM Security Specification

## 1. Data Invariants

1. **Global Default Deny**: Unmatched Firestore paths deny all reads and writes.
2. **Owner Isolation & PII Protection**: Every document in `users`, `companies`, `contacts`, `deals`, `tasks`, and `activities` is strictly readable and writable only by its authenticated, email-verified `ownerId == request.auth.uid` (or `userId == request.auth.uid` for `/users/{userId}`).
3. **No Blanket List Queries**: All `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid`. `users` forbids `list` entirely.
4. **Relational Integrity**:
   - A `Contact` referencing a non-empty `companyId` must reference an existing `Company` owned by `request.auth.uid`.
   - A `Deal` referencing a non-empty `companyId` or `contactId` must reference existing records owned by `request.auth.uid`.
   - A `Task` referencing a non-empty `relatedId` (when `relatedType != 'General'`) must reference an existing `Deal`, `Contact`, or `Company` owned by `request.auth.uid`.
   - An `ActivityLog` must reference an existing `Deal`, `Contact`, or `Company` owned by `request.auth.uid`.
5. **Temporal Integrity & Immutability**:
   - `createdAt == request.time` on creation; `createdAt == existing().createdAt` on update.
   - `updatedAt == request.time` on creation and update.
   - `ownerId` is immutable after creation (`incoming().ownerId == existing().ownerId`).
   - `ActivityLog` entries are immutable once created (`allow update: if false`).
6. **Terminal State Locking**:
   - Once a `Deal` reaches `Closed Won` or `Closed Lost`, subsequent updates are rejected.
   - Once a `Task` reaches `Completed`, subsequent updates are rejected.
7. **Strict Key & Type Enforcement**: Every create enforces `keys().hasAll(...) && keys().hasOnly(...)`, every update uses action-scoped `affectedKeys().hasOnly(...)`, and every string has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Payloads

1. **Cross-Tenant Identity Spoofing**: Creating a `Contact` with `ownerId: "victim-uid"` while authenticated as `"attacker-uid"`.
2. **Unverified Email Write**: Creating a `Company` when `request.auth.token.email_verified == false`.
3. **Shadow / Ghost Field Injection**: Updating a `Deal` with an extra field `{ isApproved: true }`.
4. **Blanket Collection Scraping**: Listing `/contacts` or `/users` without a `where('ownerId', '==', auth.uid)` filter.
5. **Cross-Tenant Relational Linking**: Creating a `Deal` with `companyId` belonging to another user's `Company`.
6. **Orphaned Activity Log**: Creating an `ActivityLog` pointing to a non-existent `relatedId`.
7. **ID Poisoning**: Creating `/companies/<200-char-invalid-id>` or `/deals/bad$id`.
8. **Resource Exhaustion (1MB String)**: Creating a `Contact` with a 5,000-character `notes` string (exceeding `1500` limit).
9. **Terminal Deal Tampering**: Updating the `value` or `stage` of a `Deal` whose existing `stage` is `Closed Won`.
10. **Terminal Task Reopening**: Updating a `Task` whose existing `status` is `Completed`.
11. **Timestamp Forgery**: Creating a `Deal` with a backdated `createdAt` instead of `serverTimestamp()`.
12. **Owner Transfer Hijack**: Updating `ownerId` on an existing `Company` to another UID.
