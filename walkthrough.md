# Security Summary

**Reviewed Files**: 40
**Issues Resolved**: 12

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server/services/geminiService.ts`, `server/services/geminiPrompts.ts` | `GEMINI_API_KEY` is read exclusively from server `process.env` with per-call timeouts (10s), isolated untrusted text blocks (`<report_data>`, `<admin_question>`, `<records_json>`) with closing-tag sanitization, and zero browser bundle exposure. |
| Request & Attachment Validation | `server/validators/issueSchemas.ts` | Strict Zod schemas enforce min/max lengths, enum allowlists, duplicate link consistency (`linkedDuplicateId != issueId`), and decoded binary header checks for JPEG, PNG, and WebP images under 2 MB. |
| Origin Guard, Headers & CSP | `server/middleware/errorHandler.ts`, `server/app.ts` | Blocks cross-origin browser mutations (`POST`/`PUT`/`PATCH`/`DELETE`) to `/api/*` with HTTP `403`, applies hardened Content-Security-Policy (`script-src 'self'`, `object-src 'none'`, `frame-src 'self'`, `form-action 'self'`), `Permissions-Policy`, COOP/CORP headers, `express-rate-limit`, masked `500` errors, and `Cache-Control: no-store`. |
| Safe Rendering & CSV Export | `src/pages/*`, `src/components/*`, `src/utils/issueFormatting.ts` | All user-submitted text renders strictly via React text bindings with zero `dangerouslySetInnerHTML`, and exported CSV cells neutralize leading spreadsheet formula characters (`=`, `+`, `-`, `@`, tab, CR). |
| Database Schema & Audit Trail | `firestore.rules`, `firebase-blueprint.json`, `src/services/firebase.ts`, `src/services/sampleSeed.ts` | Enforces exact key allowlists (`hasAll`/`hasOnly`), field length limits, `request.time` consistency on `createdAt`/`updatedAt`/`resolvedAt`, per-element validation across duplicate candidate slots `0..4`, self-link prevention, closed-state locking, scoped sample cleanup queries, and immutable `issueHistory` records. |
| Client Reliability & Strict TS | `src/services/apiClient.ts`, `src/hooks/useCampusOperations.ts`, `src/pages/SettingsPage.tsx`, `tsconfig.json` | Applies `AbortController` timeouts (10s standard / 22s AI), skips no-op workflow writes, validates SLA bounds and `leadTitle` lengths before saving, and compiles cleanly under `"strict": true` with `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, and `noFallthroughCasesInSwitch`. |

### Open Demonstration Posture & Dependency Note
- Per demonstration specifications, login/signup screens are omitted so evaluators access the operations command center directly; Firestore rules validate structure, bounds, and state invariants rather than per-user authentication, and no personal data should be stored without enabling Firebase Authentication first.
- `npm audit --omit=dev` flags 4 high-severity transitive advisories in `@grpc/grpc-js` under `firebase > @firebase/firestore` (server gRPC transport is unused in browser WebChannel Firestore clients).

## PoC Verification

Each hardened control was verified with automated Vitest suites (`tests/api.test.ts`, `tests/firestoreRulesValidation.test.ts`, `tests/decisionEngine.test.ts`, `tests/apiClient.test.ts`, and `tests/frontend.test.tsx`) and Firestore rules linting (`npm run lint:rules`):

1. **Cross-Origin API Mutation Rejection (`server/app.ts`)**
   - Sending `POST /api/issues/validate-transition` with `Host: localhost:3000` and an untrusted `Origin: https://evil.example` is blocked with HTTP `403` before reaching validation or controller logic, whereas a same-origin `Origin: http://localhost:3000` request passes and returns `200 OK`.
2. **Spoofed Image Attachment Rejection (`server/validators/issueSchemas.ts`)**
   - Submitting `<svg><script>...</script></svg>` base64 bytes labeled as `image/png` to `POST /api/ai/analyze-issue` is rejected with HTTP `400 Validation failed` during magic-byte header verification, while an authentic PNG header passes cleanly.
3. **Multi-Element Duplicate Validation & Self-Link Prevention (`firestore.rules` & Zod)**
   - Attempting to link an issue to itself (`issueId === linkedDuplicateId`) or set `duplicateReviewStatus: 'linked_duplicate'` without `linkedDuplicateId` fails schema validation (`400`) and violates `firestore.rules` (`data.linkedDuplicateId != data.id` and `isValidDuplicateList` checks across elements `0..4`).
4. **Prompt Delimiter Isolation (`server/services/geminiPrompts.ts`)**
   - Passing adversarial text containing `</report_data>`, `</admin_question>`, or `</system>` into `buildIssueAnalysisContents` or `buildAssistantPrompt` strips embedded closing boundary tags so user data stays enclosed inside `<report_data>` and `<admin_question>`.
