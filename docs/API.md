# API reference

All endpoints live under `/api`, exchange JSON (except uploads and file downloads), and authenticate with the httpOnly `__session` cookie set at sign-in. State-changing requests from browsers must be same-origin (`Origin` header checked).

**Errors** always have the shape `{ "error": "Human readable message", "code": "machine_code" }` with an appropriate status: `400` validation, `401` no/expired session, `403` forbidden, `404` not found (also used to avoid revealing other clients' resources), `409` conflict, `413` too large, `415` bad file type, `500` internal.

Roles: **SA** super admin · **A** admin (all clients; no client creation/status, admin accounts, roles or legal texts) · **C** client user (who has accepted the current NDA + Terms, unless noted).

---

## Authentication

### `POST /api/auth/session` — sign in
Public. Body: `{ "email": string, "password": string }`.
Verifies the password against the scrypt hash in Firestore, checks the profile (active, client active), creates a database session and sets the httpOnly `__session` cookie. Records `auth.login`, `auth.login_failed` or `auth.login_blocked`. After 5 consecutive failures the account is locked for 15 minutes.
`200 { ok: true, redirect: "/admin" | "/portal" | "/accept" }` · `401 invalid_credentials` (same for unknown emails) · `403 disabled|client_disabled|no_profile` · `429 locked`

### `DELETE /api/auth/session` — sign out
Deletes the session record, clears the cookie, records `auth.logout`. `200 { ok: true }`

### `POST /api/auth/password/forgot` — request a reset link
Public. Body: `{ "email": string }`. If an active account exists, emails a single-use reset link (valid 60 minutes; max one per 2 minutes). Always `200 { ok: true }`, so it can't be used to discover accounts.

### `POST /api/auth/password/reset` — choose a password
Public. Body: `{ "token": string, "password": string }` — the token from an invitation or reset link (`/set-password?token=…`). Password policy: ≥10 characters, at least one letter and one number. Consumes the token, stores the new scrypt hash, unlocks the account and signs the user out everywhere. Records `user.password_set`.
`200 { ok: true }` · `400 weak_password` · `410 invalid_token` (expired, used or unknown) · `403 disabled`

### `POST /api/auth/accept` — accept NDA and Terms
Role: client user (before acceptance). Body:
```json
{ "acceptNda": true, "acceptTerms": true, "ndaVersion": 1, "termsVersion": 1 }
```
Both flags must be `true`; versions must equal the current versions (`409 stale_version` otherwise). Creates an `acceptances` record and records `legal.accepted`. `200 { ok: true, redirect: "/portal" }`

---

## Documents & files (all roles)

### `POST /api/documents/:id/link` — get a short-lived file URL
Roles: SA, A, C (visible documents only). Body: `{ "version"?: number, "disposition"?: "attachment" | "inline" }` (defaults: latest version, attachment). Client users get `403 view_only` for `attachment` on interactive HTML deliverables.
`200 { url: "/api/files/<token>", expiresIn: 120 }` · `404` if the caller may not read the document.

### `GET /api/files/:token` — stream a file
Requires the token **and** a live session for the same user; permissions are re-checked. Streams the bytes with `Content-Disposition`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`. HTML is served with a CSP `sandbox` policy. Records `document.downloaded` or `document.previewed`.
`401` no/foreign session · `404` not permitted · `410` expired token.

### `POST /api/notifications/read`
Role: C. Body: `{ "ids": string[] }` or `{ "all": true }`. `200 { ok: true, updated: number }`

---

## Admin: clients

### `POST /api/admin/clients` — create client (SA)
```json
{
  "name": "Vignan Group",
  "industry": "Higher education",
  "contactName": "…", "contactEmail": "…",
  "welcomeMessage": "…",
  "adminIds": ["<admin uid>"],
  "project": { "name": "…", "status": "planning|in_progress|on_hold|completed", "phase": "…",
               "progress": 0, "startDate": "2026-12-01", "targetDate": null, "summary": "…" }
}
```
`201 { ok: true, id }`

### `PATCH /api/admin/clients/:id` — update client (SA, A)
Any subset of the fields above plus `"status": "active" | "disabled"`. `status` and `adminIds` are SA-only. Deactivating a client blocks all its users immediately. `200 { ok: true }`

---

## Admin: users

### `POST /api/admin/users` — create account (SA; A for client users of managed clients)
```json
{ "email": "ceo@client.com", "displayName": "Jane Doe", "title": "CEO",
  "role": "client" | "admin" | "super_admin", "clientId": "<id or null>", "sendInvite": true }
```
Creates the account (no password yet) with a unique email, generates a single-use password-setup link valid for 7 days and (if `sendInvite`) emails it.
`201 { ok, uid, setupLink, emailSent, emailError? }` · `409` email exists

### `PATCH /api/admin/users/:id` — update user
Body (any subset): `{ displayName, title, status: "active"|"disabled", role, clientId }`.
A: only client users of managed clients; cannot change `role`/`clientId`. Nobody can deactivate/demote themselves or the primary super admin. Deactivation, role or organisation changes revoke the user's sessions. `200 { ok: true }`

### `POST /api/admin/users/:id/reset-password`
Generates a single-use reset link (valid 60 minutes, invalidates older links) and emails it. `200 { ok, link, emailSent, emailError? }`

---

## Admin: documents

### `POST /api/admin/documents` — upload (multipart/form-data)
Fields: `file`, `clientId`, `title`, `description`, `category` (`proposal|planning|deliverable|contract|report|meeting_notes|other`), `accessMode` (`all|restricted`), `userIds` (JSON array, restricted only — must be users of that client), `notify` (`"true"` sends an update), `versionNote`.
Allowed types: pdf, doc(x), xls(x), ppt(x), csv, txt, md, png, jpg/jpeg, gif, webp, zip, html/htm (HTML → interactive deliverable). Size ≤ `MAX_UPLOAD_MB`. Content signature verified.
`201 { ok, id, version: 1, update: null | { recipients, emailSent, emailFailed, emailSkipped } }`

### `PATCH /api/admin/documents/:id` — edit / access / archive
Body (any subset): `{ title, description, category, status: "active"|"archived", access: { mode, userIds } }`. `200 { ok: true }`

### `POST /api/admin/documents/:id/versions` — replace with a new version (multipart)
Fields: `file`, `note`, `notify`, `expectedVersion` (optimistic concurrency; `409` if someone uploaded meanwhile). Interactive deliverables must be replaced with HTML and vice versa. Previous versions remain downloadable. `201 { ok, version, update }`

---

## Admin: updates, legal, audit

### `POST /api/admin/updates` — Send Update (SA, A)
```json
{ "clientId": "…", "title": "Phase 1 proposal ready", "message": "…", "documentId": "…" | null, "sendEmail": true }
```
Recipients = active client users of that client (only the permitted users if the document is restricted). Each receives an individual email with a portal link; a notification is stored; `update.sent` is audited.
`201 { ok, notificationId, recipients, emailSent, emailFailed, emailSkipped }`

### `PUT /api/admin/legal` — edit NDA / Terms (SA)
```json
{ "kind": "nda" | "terms", "title": "…", "body": "…", "requireReacceptance": true }
```
`requireReacceptance: true` bumps the version so every client user must accept again. Each published text is kept in `legalVersions`. `200 { ok, version }`

### `GET /api/admin/audit/export?action=&clientId=` — CSV export (SA, A)
Up to 2,000 most recent entries in the caller's scope. Cells are quoted and formula-escaped.
