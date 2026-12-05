# Database schema (Cloud Firestore)

Only the server (Firebase Admin SDK) accesses Firestore. [`firestore.rules`](../firestore.rules) deny every direct client read/write, so isolation cannot be bypassed from a browser. Timestamps are Firestore server timestamps.

## `users/{uid}` — accounts (auto id)
| Field | Type | Notes |
| --- | --- | --- |
| email | string | lower-case |
| displayName, title | string | |
| role | `super_admin` \| `admin` \| `client` | source of truth for authorization |
| clientId | string \| null | required for `client` |
| status | `active` \| `disabled` | |
| passwordHash | string \| null | `scrypt$N$r$p$salt$hash`; null until the user sets a password. Never sent to the browser |
| passwordSetAt | timestamp \| null | |
| failedLogins, lockedUntil | number, timestamp \| null | brute-force lockout |
| ndaAcceptedVersion, termsAcceptedVersion | number \| null | compared with `settings/legal` on every request |
| acceptedAt, lastLoginAt, createdAt, updatedAt | timestamp | |
| createdBy | uid | |

## `userEmails/{email}` — unique email index
`{ uid, createdAt }`. Created in the same transaction as the user, which makes email addresses unique and gives O(1) lookup at sign-in.

## `sessions/{sha256(token)}`
`{ uid, createdAt, expiresAt, ip, userAgent }`. The raw token exists only in the user's httpOnly cookie. Deleted on sign-out, and for all of a user's sessions on deactivation, role/organisation change or password change.

## `passwordTokens/{sha256(token)}` — invitation & reset links
`{ uid, purpose: "setup" | "reset", issuedAtMs, createdAt, expiresAt }`. Single-use (deleted in a transaction when used); issuing a new link deletes older ones. Setup links last 7 days, reset links 60 minutes.

## `clients/{clientId}`
| Field | Type |
| --- | --- |
| name, industry, contactName, contactEmail, welcomeMessage | string |
| status | `active` \| `disabled` |
| adminIds | string[] — account managers (informational; every admin can access every client) |
| project | `{ name, status, phase, progress (0–100), startDate, targetDate (YYYY-MM-DD \| null), summary }` |
| createdAt, updatedAt, createdBy | |

## `documents/{docId}`
| Field | Type | Notes |
| --- | --- | --- |
| clientId | string | owning organisation |
| title, description | string | |
| category | `proposal` \| `planning` \| `deliverable` \| `contract` \| `report` \| `meeting_notes` \| `other` | |
| status | `active` \| `archived` | archived = hidden from clients |
| interactive | boolean | HTML deliverable shown in sandboxed viewer |
| currentVersion | number | |
| latest | `{ version, fileName, mimeType, size, uploadedAt, uploadedBy }` | denormalised for listings |
| access | `{ mode: "all" \| "restricted", userIds: string[] }` | |

### `documents/{docId}/versions/{n}`
`version, blobId, fileName, mimeType, size, sha256, note, uploadedAt, uploadedBy, uploadedByEmail` — every version is retained.

## `blobs/{blobId}` and `blobs/{blobId}/chunks/{00000…}`
Private file storage. Metadata: `size, sha256, chunkCount, mimeType, fileName, createdAt`. Chunks: `{ i, data: Bytes (≤900 KB) }`. The metadata doc is written last, so partially uploaded blobs are never referenced.

## `notifications/{id}`
`clientId, title, message, documentId, documentTitle, recipientIds[], readBy[], emailRequested, emailSent, emailFailed, createdAt, createdBy, createdByEmail`.
Clients query `recipientIds array-contains <uid>`, so a notification can only ever be listed by its recipients.

## `acceptances/{id}` — immutable acceptance records
`uid, email, displayName, clientId, ndaAccepted, termsAccepted, ndaVersion, termsVersion, ndaTitle, termsTitle, acceptedAt, ip, userAgent`.

## `settings/legal`
`{ nda: { title, body, version, updatedAt, updatedByEmail }, terms: { … } }` — seeded with defaults on first use.

## `legalVersions/{id}` — history of every published legal text
`kind, title, body, version, createdAt, createdByEmail`.

## `auditLogs/{id}` — append-only audit trail
`action, actorUid, actorEmail, actorRole, clientId, targetType, targetId, summary, meta, ip, userAgent, createdAt`.

Actions: `auth.login`, `auth.logout`, `auth.login_failed`, `auth.login_blocked`, `legal.accepted`, `legal.updated`, `client.created`, `client.updated`, `client.activated`, `client.deactivated`, `user.created`, `user.updated`, `user.role_changed`, `user.deactivated`, `user.reactivated`, `user.password_reset`, `user.password_set`, `document.uploaded`, `document.version_added`, `document.updated`, `document.access_changed`, `document.archived`, `document.restored`, `document.downloaded`, `document.previewed`, `update.sent`.

## Indexes
[`firestore.indexes.json`](../firestore.indexes.json) declares the composite indexes used by audit-log filtering (`clientId + createdAt`, `action + createdAt`, `clientId + action + createdAt`) and disables indexing of chunk bytes. Every other query (including `sessions` / `passwordTokens` by `uid`) uses single-field indexes that Firestore creates automatically. Optional: Firestore TTL policies on `sessions.expiresAt` and `passwordTokens.expiresAt`.
