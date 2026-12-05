import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "./firebase-admin";
import { env } from "./env";
import { hashPassword } from "./password";

/**
 * Database-backed authentication primitives (no Firebase Authentication).
 *
 *  - Sessions: a random 256-bit token lives only in the user's httpOnly cookie;
 *    Firestore stores its SHA-256 hash (`sessions/{hash}`), so a database leak
 *    does not expose usable session tokens.
 *  - Password links: single-use random tokens, likewise stored hashed
 *    (`passwordTokens/{hash}`), with an expiry.
 *  - Lockout: repeated failed sign-ins lock the account temporarily.
 */

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
const SETUP_LINK_DAYS = 7;
const RESET_LINK_MINUTES = 60;

/* --------------------------------------------------------------- accounts */

export function normaliseEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function uidForEmail(email: string): Promise<string | null> {
  const snap = await db().collection(COLLECTIONS.userEmails).doc(normaliseEmail(email)).get();
  return snap.exists ? (snap.get("uid") as string) : null;
}

export class EmailTakenError extends Error {
  constructor() {
    super("A user with this email already exists.");
  }
}

/**
 * Creates a user profile and claims its email atomically. Email uniqueness is
 * enforced by the `userEmails/{email}` document, created in the same transaction.
 */
export async function createAccount(profile: Record<string, unknown> & { email: string }, password?: string): Promise<string> {
  const email = normaliseEmail(profile.email);
  const userRef = db().collection(COLLECTIONS.users).doc();
  const emailRef = db().collection(COLLECTIONS.userEmails).doc(email);
  const passwordHash = password ? await hashPassword(password) : null;
  await db().runTransaction(async (tx) => {
    if ((await tx.get(emailRef)).exists) throw new EmailTakenError();
    tx.create(emailRef, { uid: userRef.id, createdAt: FieldValue.serverTimestamp() });
    tx.create(userRef, {
      ...profile,
      email,
      passwordHash,
      passwordSetAt: passwordHash ? FieldValue.serverTimestamp() : null,
      failedLogins: 0,
      lockedUntil: null,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  return userRef.id;
}

export async function setPassword(uid: string, password: string) {
  await db()
    .collection(COLLECTIONS.users)
    .doc(uid)
    .update({ passwordHash: await hashPassword(password), passwordSetAt: FieldValue.serverTimestamp(), failedLogins: 0, lockedUntil: null });
}

/* --------------------------------------------------------------- sessions */

export async function createSession(uid: string, meta: { ip: string | null; userAgent: string | null }) {
  const token = newToken();
  const expiresAt = Timestamp.fromMillis(Date.now() + env.sessionHours * 3600_000);
  await db().collection(COLLECTIONS.sessions).doc(sha256(token)).set({
    uid,
    createdAt: FieldValue.serverTimestamp(),
    expiresAt,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { token, maxAge: env.sessionHours * 3600 };
}

/** Returns the uid for a valid, unexpired session token (or null). */
export async function sessionUid(token: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const ref = db().collection(COLLECTIONS.sessions).doc(sha256(token));
  const snap = await ref.get();
  if (!snap.exists) return null;
  const expiresAt = snap.get("expiresAt") as Timestamp | undefined;
  if (!expiresAt || expiresAt.toMillis() < Date.now()) {
    await ref.delete().catch(() => undefined);
    return null;
  }
  return snap.get("uid") as string;
}

export async function deleteSession(token: string) {
  await db().collection(COLLECTIONS.sessions).doc(sha256(token)).delete().catch(() => undefined);
}

/** Signs a user out everywhere (deactivation, role change, password change). */
export async function revokeSessions(uid: string) {
  const snap = await db().collection(COLLECTIONS.sessions).where("uid", "==", uid).get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db().batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

/* ---------------------------------------------------------- password links */

/**
 * Issues a single-use link to choose a password. Any earlier unused link for
 * the same user is invalidated, so only the newest link works.
 */
export async function issuePasswordLink(uid: string, purpose: "setup" | "reset"): Promise<string> {
  const col = db().collection(COLLECTIONS.passwordTokens);
  const old = await col.where("uid", "==", uid).get();
  const batch = db().batch();
  old.docs.forEach((d) => batch.delete(d.ref));
  const token = newToken();
  const ttl = purpose === "setup" ? SETUP_LINK_DAYS * 86400_000 : RESET_LINK_MINUTES * 60_000;
  batch.set(col.doc(sha256(token)), {
    uid,
    purpose,
    issuedAtMs: Date.now(),
    createdAt: FieldValue.serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + ttl),
  });
  await batch.commit();
  return `${env.appUrl}/set-password?token=${token}`;
}

export async function lastPasswordLinkAt(uid: string): Promise<number | null> {
  const snap = await db().collection(COLLECTIONS.passwordTokens).where("uid", "==", uid).get();
  const times = snap.docs.map((d) => Number(d.get("issuedAtMs")) || 0);
  return times.length ? Math.max(...times) : null;
}

/** Validates a password-link token without consuming it. */
export async function peekPasswordToken(token: string) {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const snap = await db().collection(COLLECTIONS.passwordTokens).doc(sha256(token)).get();
  if (!snap.exists) return null;
  if ((snap.get("expiresAt") as Timestamp).toMillis() < Date.now()) return null;
  return { uid: snap.get("uid") as string, purpose: snap.get("purpose") as "setup" | "reset" };
}

/** Consumes a token atomically: it can only ever be used once. */
export async function consumePasswordToken(token: string): Promise<{ uid: string; purpose: "setup" | "reset" } | null> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const ref = db().collection(COLLECTIONS.passwordTokens).doc(sha256(token));
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    tx.delete(ref);
    if ((snap.get("expiresAt") as Timestamp).toMillis() < Date.now()) return null;
    return { uid: snap.get("uid") as string, purpose: snap.get("purpose") as "setup" | "reset" };
  });
}
