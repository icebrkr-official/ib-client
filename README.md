# icebrkr Secure Client Portal

A private, invite-only portal where icebrkr administrators manage client organisations, users, documents and project updates, and where each client gets a personalised, isolated workspace — including interactive deliverables such as the **Vignan Group Command Centre**.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · Cloud Firestore as the only database (works on the free Spark plan) · built-in email/password authentication (no Firebase Auth, no Google sign-in) · Nodemailer (any SMTP provider).

**Branding:** `public/icon.jpeg` is the logo, favicon, app icon and email header. The colour scheme comes from it: ink `#111111` on white with the logo's signal colours red `#FC3933`, amber `#FDA520` and green `#4CAA2A` (tokens in `app/globals.css`). If you replace `public/icon.jpeg`, also copy it to `app/icon.jpeg` and `app/apple-icon.jpeg`.

- [API reference](docs/API.md)
- [Database schema & security model](docs/DATABASE.md)

---

## Features

| Area | What it does |
| --- | --- |
| **Authentication** | Email + password checked against scrypt hashes stored in Firestore; database-backed sessions in an httpOnly cookie (8 h default). No public sign-up. Passwords are chosen through single-use links (invite: 7 days, reset: 60 min). 5 failed sign-ins lock the account for 15 minutes. Self-service "Forgot password". |
| **Roles** | **Super Admin** (everything, incl. admins, legal docs, client status) · **Admin** (all clients: client users, documents, project info, updates, audit — but cannot create/deactivate clients, manage admin accounts or roles, or edit legal texts) · **Client User** (own organisation only). |
| **NDA & Terms** | Mandatory on first login, two separate checkboxes, versioned. Publishing a new version forces re-acceptance. Every acceptance is stored with identity, versions, timestamp, IP and user agent. Admins edit the texts. |
| **Client dashboard** | Overview (company, welcome message, project status, recent updates, recent documents) · Client Deliverables · Documents (search/filter/sort, grouped by category, preview, download, version history) · Project (details, proposals, planning, deliverables, reports, update timeline) · Notifications (read/unread, links to documents). |
| **Admin console** | Dashboard · Clients (create/edit/activate/deactivate, assign admins, project info) · Users (create clients/admins, roles, organisation, deactivate/reactivate, password reset) · Documents (upload, categories, versions, replace, archive/restore, per-user access, history) · **Send Update** · Audit Log (filters, pagination, CSV export, acceptance records) · Legal Documents. |
| **Send Update** | Choose client → title → message → optional document → individual emails with a secure portal link to every authorised user of that client only (restricted documents notify only their permitted users) → in-portal notification → audit entry. |
| **Interactive deliverables** | HTML files are published as interactive deliverables and rendered unmodified in a sandboxed viewer (all tabs, charts and scripts keep working). They are **view-only for clients**: no download button, download links are refused server-side, and the file cannot be opened directly in a browser tab. Admins update one with **Update HTML** (Documents list, the client page or the document page); previous versions stay in the version history. |
| **Audit** | Logins/logouts/blocked logins, acceptances, uploads/versions/downloads/previews, access changes, archive/restore, account creation/(de)activation/role changes/password resets, client changes, legal edits, updates sent. |

---

## 1. Prerequisites

- Node.js 20+ (22 recommended)
- A Firebase project for Cloud Firestore (the existing one is `ib-client-63050`). Firebase Authentication is **not** used and does not need to be enabled.
- An SMTP account for email (optional — without it, notifications still appear in the portal and setup links are shown to the admin)
- For the local emulator only: Java 11+ and `npx firebase-tools`

## 2. Firebase setup (one time)

1. **Firestore Database** → create a database (production mode, any region).
2. **Project settings → Service accounts → Generate new private key.** Keep the JSON safe; you will copy three values from it.
3. Deploy the security rules and indexes:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules,firestore:indexes --project ib-client-63050
   ```
   The rules deny **all** direct browser access to Firestore; the app only reads/writes through the server.
4. *(Optional)* In the Google Cloud console → Firestore → **TTL**, add TTL policies on `sessions.expiresAt` and `passwordTokens.expiresAt` so expired records are purged automatically (the app already ignores and deletes them when seen).

> **Why no Cloud Storage?** Firebase Cloud Storage needs the paid Blaze plan. To stay on the free plan, files are stored privately in Firestore in ≤900 KB chunks and streamed only through the authenticated download route. The free tier provides 1 GiB — keep `MAX_UPLOAD_MB` modest (default 15 MB). See *Scaling* below to switch to Cloud Storage later.

## 3. Configure environment

```bash
cp .env.example .env.local
```

Fill in `.env.local` (all variables are documented in [`.env.example`](.env.example)):

| Variable | Notes |
| --- | --- |
| `APP_URL` | Public URL used in every email link (invites, password resets, updates). Defaults to `https://clients.icebrkr.space` |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | **Secret.** The `project_id`, `client_email` and `private_key` values from the service-account JSON. Keep the private key in quotes; `\n` escapes are fine |
| `FILE_TOKEN_SECRET` | **Secret.** ≥32 chars, signs short-lived file links. `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `SMTP_*`, `EMAIL_FROM` | **Secret.** Any SMTP provider (Google Workspace, Microsoft 365, Brevo, SendGrid, SES …) |
| `SESSION_HOURS`, `MAX_UPLOAD_MB`, `FILE_LINK_TTL_SECONDS`, `NEXT_PUBLIC_DISPLAY_TIMEZONE` | Optional tuning |

Secrets are only read on the server (`lib/server/*`, guarded by `server-only`) and never reach the browser bundle.

## 4. Install and create the initial super admin

```bash
npm install
npm run create-super-admin
```

This creates (or repairs) **bennet@icebrkr.one** as Super Admin, seeds the default NDA and Terms, and prints a **single-use link** (valid 7 days) to choose the password at `/set-password`. Options:

```bash
npm run create-super-admin -- --email bennet@icebrkr.one --name "Bennet" --password "…"
```

The address in `SUPER_ADMIN_EMAIL` can never be demoted or deactivated from the UI or API. The script is safe to re-run (e.g. to re-enable or unlock the account, or with `--password` to reset it).

## 5. Publish the Vignan Group deliverable

```bash
npm run seed:vignan
```

Creates the **Vignan Group** client (if missing) and publishes `Vignan Group Command Centre.html` as an interactive deliverable visible only to Vignan Group users. Re-running publishes a new version only if the file changed. After this, the deliverable is a normal document: admins can replace it with a new version, restrict it to specific users, archive it or send an update about it — all from **Admin → Documents**. Any other HTML deliverable can be uploaded the same way through the UI.

> The HTML file is a confidential client deliverable. Don't commit it to a public repository.

## 6. Run

```bash
npm run dev      # http://localhost:3000
npm run build && npm start
```

Typical first workflow: sign in as super admin → **Clients → New client** → **Users → New user** (the user receives an invitation with a password-setup link) → **Documents → Upload** → **Send Update**. The client user signs in, accepts the NDA and Terms, and lands on their dashboard.

## 7. Local development with the Firestore emulator (optional, no real data)

```bash
npx firebase-tools emulators:start --only firestore --project demo-icebrkr
```

In another terminal, run the app against the emulators:

```bash
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_PROJECT_ID=demo-icebrkr FIREBASE_CLIENT_EMAIL= FIREBASE_PRIVATE_KEY=
npm run create-super-admin -- --password "ChangeMe#2026"
npm run seed:vignan
npm run dev
```


## 8. Deployment

The app needs a Node.js server (route handlers, session cookies, streaming downloads). Any of these work:

**Vercel**
1. Import the repository. Framework preset: Next.js.
2. Add every variable from `.env.example` under *Settings → Environment Variables*. For `FIREBASE_PRIVATE_KEY`, paste the `private_key` value from the service-account JSON as-is — with or without quotes, with `\n` escapes or real line breaks; the app normalises it. After changing environment variables, **redeploy** so they take effect.
3. Set `APP_URL` to the production URL (used in invitation, reset and update emails).
4. Deploy. Body size limits: Vercel functions accept request bodies up to 4.5 MB, so on Vercel set `MAX_UPLOAD_MB=4` or use a host without that limit for larger uploads.

**Google Cloud Run / Firebase App Hosting / any Docker host**
```bash
npm ci && npm run build
npm start               # listens on $PORT (default 3000)
```
Provide the same environment variables (use Secret Manager for the secrets). On Google Cloud you may omit `FIREBASE_CLIENT_EMAIL`/`FIREBASE_PRIVATE_KEY` and grant the runtime service account the *Cloud Datastore User* role instead.

**Production checklist**
- [ ] HTTPS only (`secure` cookies and HSTS are enabled automatically in production)
- [ ] `FILE_TOKEN_SECRET` set and unique per environment
- [ ] Firestore rules + indexes deployed
- [ ] SMTP configured and a test update sent
- [ ] Super admin created; the bootstrap password link used and discarded

## 9. Security model (summary)

- **Server-side authorization everywhere.** Every page calls `requireClient/requireAdmin/requireSuperAdmin`, and every API route calls `authorize()`; the session is looked up in Firestore on every request, and the profile (role, status, organisation) is re-read each time. Deactivating a user or client takes effect immediately.
- **Client isolation.** Client users only ever see documents where `clientId` = their organisation *and* the document is active *and* (access = all *or* they are on the allow-list). Every icebrkr admin can access all clients; client users can never see another organisation. Firestore rules deny all direct client access.
- **Private files, no public URLs.** Downloads use `POST /api/documents/:id/link`, which returns a link signed with HMAC-SHA256, bound to the requesting user, valid for 120 s, and still requiring the same user's live session. Responses are `Cache-Control: no-store`, `nosniff`, `Content-Disposition` controlled.
- **View-only deliverables.** For client users, `/api/documents/:id/link` refuses `attachment` links for HTML deliverables, and `/api/files/:token` serves them only inline into the portal's iframe (`Sec-Fetch-Dest: iframe`). Note that anything displayed in a browser can ultimately be captured (screenshots, dev tools); this prevents casual downloading, not a determined user.
- **Interactive HTML sandboxing.** Deliverables are served with a `Content-Security-Policy: sandbox allow-scripts …` header and shown in a sandboxed iframe: their scripts run, but in an opaque origin with no access to portal cookies, storage or APIs, and no network access (`connect-src 'none'`).
- **Uploads.** Extension allow-list, MIME derived server-side, magic-byte signature check, size limit, filename sanitisation.
- **Passwords.** Hashed with scrypt (N=32768, r=8, p=1, 16-byte salt) in `users.passwordHash`; never returned by any page or API. Policy: ≥10 characters with a letter and a number. Passwords are never generated for or emailed to users — accounts start with no password and a single-use setup link. Unknown emails take the same time and get the same error as wrong passwords.
- **Brute force.** 5 consecutive failures lock the account for 15 minutes (audited as `auth.login_failed`); forgot-password is limited to one link per account per 2 minutes and never reveals whether an email exists.
- **Sessions & CSRF.** A random 256-bit token in an httpOnly, `SameSite=Lax` cookie (`Secure` in production); Firestore stores only its SHA-256 hash with an expiry. Sign-out deletes the session; deactivation, role/organisation changes and password changes revoke all of the user's sessions. Same-origin `Origin` check on all state-changing APIs.
- **Password links.** 256-bit random, stored hashed, single-use (consumed in a transaction), expiring; issuing a new link invalidates older ones.
- **Security headers** (`next.config.ts`): `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, HSTS.
- **Audit log** is append-only from the application's perspective (no update/delete endpoints).

## 10. Project structure

```
app/
  login/  forgot-password/  set-password/  accept/   public auth + NDA acceptance
  portal/                                  client dashboard (overview, deliverables, documents, project, notifications)
  admin/                                   admin console (clients, users, documents, updates, audit, legal)
  api/                                     route handlers (see docs/API.md)
components/                                shell, UI primitives, document + admin components
lib/
  server/                                  server-only: firestore, auth (sessions, links), password hashing, session, access control, data, storage, email, audit, tokens
  client/                                  browser fetch helpers
  types.ts  constants.ts  format.ts        shared
scripts/                                   create-super-admin, seed-vignan
firestore.rules  firestore.indexes.json  firebase.json
```

## Scaling notes

- **Larger files:** upgrade to Blaze and replace `lib/server/storage.ts` (`putBlob`/`streamBlob`) with Cloud Storage — the rest of the app only uses those two functions.
- **Free-tier quotas:** 50k reads / 20k writes / 1 GiB per day-project. A 10 MB download costs ~12 reads.
