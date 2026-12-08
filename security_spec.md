# CampusMind Security Specification & Firestore Rule Invariants

## Demonstration Environment Access Model
Per project specification, CampusMind intentionally excludes user login/signup screens so judges and campus operators land directly on the operational command center. Therefore, Firestore rules operate in an **open demonstration posture** with strict schema, type, enum, size, immutability, and server-timestamp enforcement rather than per-user authentication gates. No personal information (emails, phone numbers, student IDs) is stored in Firestore.

## Data Invariants
1. **Strict Schema & No Shadow Fields**: Every write to `/issues`, `/departments`, `/issueHistory`, `/notifications`, and `/system` must match exact allowlisted keys (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update).
2. **Path Variable Hardening**: All single-document operations validate `isValidId(docId)` (`^[a-zA-Z0-9_-]{3,64}$`).
3. **Boundary Limits**: Every string field enforces `.size()` upper and lower bounds matching `firebase-blueprint.json` to prevent oversized payload injection.
4. **Immutable Audit Trail**: `/issueHistory/{historyId}` documents cannot be updated or deleted once created (`allow update, delete: if false;`), and `issueId` must reference an existing issue document.
5. **Immutable Origin & Creation Timestamps**: On `/issues/{issueId}`, `id`, `dataOrigin`, and `createdAt` cannot be modified after creation (`incoming().createdAt == existing().createdAt`).
6. **Temporal Integrity**: `createdAt` on create and `updatedAt` on update must equal `request.time` (enforced via `serverTimestamp()`). Additionally, user-created tickets disallow pre-populated `resolvedAt`, and updates enforce `resolvedAt == request.time` if and only if `status in ['Resolved', 'Closed']`.
7. **Status Transition & Duplicate Link Guard**: Once an issue reaches `Closed`, non-reopen arbitrary field mutations are restricted, status values must belong to the 6 valid operational states, every entry `0..4` of `duplicateCandidates` is validated by `isValidDuplicateItem`, `linkedDuplicateId` must match `duplicateReviewStatus == 'linked_duplicate'`, and self-linking (`linkedDuplicateId != data.id`) is blocked.
8. **API Mutation Origin, Attachment & Prompt Boundaries**: Browser cross-origin state-changing requests to `/api/*` are rejected (`403`), uploaded images must pass decoded magic-byte inspection (JPEG, PNG, WebP under 2 MB) in Zod schemas, and prompt inputs are isolated inside sanitized XML boundaries (`<report_data>`, `<admin_question>`, `<records_json>`).

## Adversarial Payloads ("Dirty Dozen")
1. **Shadow Field Injection**: Creating an issue with an extra `isVerifiedAdmin: true` property -> rejected by `hasOnly(...)`.
2. **Oversized ID Poisoning**: Creating `/issues/` with a 500-character document ID -> rejected by `isValidId(issueId)`.
3. **Oversized Description Exhaustion**: Submitting a 10,000-character description -> rejected by `data.description.size() <= 2500`.
4. **Invalid Category Enum**: Submitting `category: "Hacking"` -> rejected by category allowlist.
5. **Invalid Department Enum**: Assigning `assignedDepartment: "ExternalVendor"` -> rejected by department allowlist.
6. **Forged Creation or Resolution Timestamp**: Updating an issue to rewrite `createdAt` or spoof `resolvedAt` -> rejected by `incoming().createdAt == existing().createdAt` and `resolvedAt == request.time`.
7. **Unbounded or Poisoned Duplicate Array**: Injecting 50 duplicate candidates or poisoning index `1..4` -> rejected by `data.duplicateCandidates.size() <= 5` and per-element `isValidDuplicateItem(listVal[0..4])` checks; self-links rejected by `linkedDuplicateId != data.id`.
8. **Type Confusion on Priority Score**: Setting `priorityScore: "high"` instead of number -> rejected by `data.priorityScore is number`.
9. **Out-of-Range Priority Score**: Setting `priorityScore: 9999` -> rejected by `data.priorityScore >= 0 && data.priorityScore <= 100`.
10. **Audit Log Tampering**: Updating or deleting `/issueHistory/{historyId}` -> rejected by `allow update, delete: if false;` (except sample cleanup of `Workspace Seeder` entries).
11. **Spoofed Attachment Headers**: Sending `<svg>` or text bytes disguised as `image/png` -> rejected by decoded header verification in `hasMatchingImageMagicBytes`.
12. **Cross-Origin API Forgery**: Submitting `POST /api/*` from an untrusted `Origin` -> rejected with HTTP `403`.

