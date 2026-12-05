import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { normalizePrivateKey } from "./private-key";

/**
 * Cloud Firestore (server-side only) — the portal's single database. It holds
 * accounts, password hashes, sessions, documents and the audit log. Firebase
 * Authentication is NOT used: authentication is implemented in lib/server/auth.ts.
 *
 * Credentials come exclusively from server-side environment variables:
 *  - FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY (service account), or
 *  - GOOGLE_APPLICATION_CREDENTIALS (application default credentials), or
 *  - FIRESTORE_EMULATOR_HOST for the local emulator.
 */
export const MISSING_CREDENTIALS_MESSAGE = `Firestore credentials are not configured.

Set these in .env.local (then restart), copied from the service-account key JSON
(Firebase console → Project settings → Service accounts → "Generate new private key"):
  FIREBASE_PROJECT_ID=...
  FIREBASE_CLIENT_EMAIL=...
  FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"
Alternatively set GOOGLE_APPLICATION_CREDENTIALS, or run on Google Cloud with a service account.
For local testing without a real project: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`;

/** Diagnostic for an unreadable key — describes its shape, never its content. */
const INVALID_KEY_MESSAGE = (raw: string) =>
  `FIREBASE_PRIVATE_KEY could not be parsed (length ${raw.length}, ` +
  `starts with ${JSON.stringify(raw.trim().slice(0, 12))}, contains "BEGIN PRIVATE KEY": ${raw.includes("BEGIN PRIVATE KEY")}). ` +
  `Paste the "private_key" value from the service-account JSON exactly as it appears there ` +
  `(with or without the surrounding quotes, "\\n" escapes or real line breaks are all accepted), then redeploy.`;

function createApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  // Service-account values from the environment.
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const rawKey = process.env.FIREBASE_PRIVATE_KEY;
  if (clientEmail && rawKey) {
    const privateKey = normalizePrivateKey(rawKey);
    if (!privateKey) throw new Error(INVALID_KEY_MESSAGE(rawKey));
    try {
      return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
    } catch (e) {
      if ((e as { code?: string }).code === "app/invalid-credential") throw new Error(INVALID_KEY_MESSAGE(rawKey));
      throw e;
    }
  }

  // Otherwise: emulator, GOOGLE_APPLICATION_CREDENTIALS, or a Google Cloud runtime identity.
  const onGoogleCloud = Boolean(process.env.K_SERVICE || process.env.GOOGLE_CLOUD_PROJECT || process.env.FUNCTION_TARGET);
  if (!process.env.FIRESTORE_EMULATOR_HOST && !process.env.GOOGLE_APPLICATION_CREDENTIALS && !onGoogleCloud) {
    throw new Error(MISSING_CREDENTIALS_MESSAGE);
  }
  return initializeApp({ projectId });
}

let firestore: Firestore | null = null;

export function db(): Firestore {
  if (!firestore) {
    firestore = getFirestore(createApp());
    try {
      firestore.settings({ ignoreUndefinedProperties: true });
    } catch {
      // settings() can only be called once per instance (e.g. during HMR) — safe to ignore.
    }
  }
  return firestore;
}

export const COLLECTIONS = {
  users: "users",
  userEmails: "userEmails", // unique email → uid index
  sessions: "sessions",
  passwordTokens: "passwordTokens",
  clients: "clients",
  documents: "documents",
  blobs: "blobs",
  notifications: "notifications",
  acceptances: "acceptances",
  auditLogs: "auditLogs",
  settings: "settings",
  legalVersions: "legalVersions",
} as const;
