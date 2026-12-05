import "server-only";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

/**
 * Cloud Firestore (server-side only) — the portal's single database. It holds
 * accounts, password hashes, sessions, documents and the audit log. Firebase
 * Authentication is NOT used: authentication is implemented in lib/server/auth.ts.
 *
 * Credentials come exclusively from server-side environment variables:
 *  - FIREBASE_SERVICE_ACCOUNT_PATH (downloaded service-account JSON file), or
 *  - FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY (service account), or
 *  - GOOGLE_APPLICATION_CREDENTIALS (application default credentials), or
 *  - FIRESTORE_EMULATOR_HOST for the local emulator.
 */
export const MISSING_CREDENTIALS_MESSAGE = `Firestore credentials are not configured.

Do ONE of the following in .env.local (then restart):
  A) FIREBASE_SERVICE_ACCOUNT_PATH=./service-account.json
     (Firebase console → Project settings → Service accounts → "Generate new private key";
      save the downloaded JSON in the project folder — it is git-ignored)
  B) FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY copied from that JSON
  C) GOOGLE_APPLICATION_CREDENTIALS=<path to the JSON> (or run on Google Cloud with a service account)
For local testing without a real project: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`;

function createApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  // A) Path to the downloaded service-account JSON file.
  const jsonPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (jsonPath) {
    let sa: { project_id?: string; client_email?: string; private_key?: string };
    try {
      // Runtime-only path from an env var: tell Turbopack not to trace it.
      sa = JSON.parse(readFileSync(resolve(/* turbopackIgnore: true */ process.cwd(), jsonPath), "utf8"));
    } catch (e) {
      throw new Error(`Could not read FIREBASE_SERVICE_ACCOUNT_PATH (${jsonPath}): ${(e as Error).message}`);
    }
    if (!sa.client_email || !sa.private_key) throw new Error(`${jsonPath} is not a service-account key file.`);
    const projectId = process.env.FIREBASE_PROJECT_ID || sa.project_id;
    return initializeApp({ credential: cert({ projectId, clientEmail: sa.client_email, privateKey: sa.private_key }), projectId });
  }

  // B) Individual variables.
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (clientEmail && privateKey) {
    return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
  }

  // C) Emulator, GOOGLE_APPLICATION_CREDENTIALS, or a Google Cloud runtime identity.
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
