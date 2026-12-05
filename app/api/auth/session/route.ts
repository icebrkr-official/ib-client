import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { z } from "zod";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { SESSION_COOKIE } from "@/lib/server/env";
import { fail, handler, parseJson } from "@/lib/server/api";
import { loadSessionUser } from "@/lib/server/session";
import { audit, requestMeta } from "@/lib/server/audit";
import { LOCKOUT_MINUTES, MAX_FAILED_LOGINS, createSession, deleteSession, sessionUid, uidForEmail } from "@/lib/server/auth";
import { verifyPassword } from "@/lib/server/password";
import { getUser } from "@/lib/server/data";

const BLOCKED_MESSAGES: Record<string, string> = {
  no_profile: "This account is not authorised for the portal. Contact your icebrkr administrator.",
  disabled: "This account has been deactivated. Contact your icebrkr administrator.",
  client_disabled: "Portal access for your organisation is currently inactive. Contact your icebrkr administrator.",
};
const INVALID = "Incorrect email or password.";

/**
 * POST /api/auth/session — sign in with email + password. Passwords are
 * verified against the scrypt hash in Firestore; there is no sign-up endpoint.
 * After MAX_FAILED_LOGINS consecutive failures the account is locked for
 * LOCKOUT_MINUTES.
 */
export const POST = handler(async (request: Request) => {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && new URL(origin).host !== host) throw fail(403, "Cross-origin request rejected.", "csrf");

  const { email, password } = await parseJson(
    request,
    z.object({ email: z.string().trim().min(3).max(200), password: z.string().min(1).max(200) }),
  );

  const uid = await uidForEmail(email);
  const ref = uid ? db().collection(COLLECTIONS.users).doc(uid) : null;
  const snap = ref ? await ref.get() : null;

  const lockedUntil = snap?.get("lockedUntil") as Timestamp | null | undefined;
  if (lockedUntil && lockedUntil.toMillis() > Date.now()) {
    throw fail(429, `Too many failed attempts. Try again in ${Math.ceil((lockedUntil.toMillis() - Date.now()) / 60000)} minute(s) or reset your password.`, "locked");
  }

  // verifyPassword spends the same time for unknown accounts (no user enumeration by timing).
  const valid = await verifyPassword(password, snap?.exists ? (snap.get("passwordHash") as string | null) : null);
  if (!valid || !ref || !snap?.exists) {
    if (ref && snap?.exists) {
      const failed = (Number(snap.get("failedLogins")) || 0) + 1;
      const lock = failed >= MAX_FAILED_LOGINS;
      await ref.update({
        failedLogins: lock ? 0 : failed,
        lockedUntil: lock ? Timestamp.fromMillis(Date.now() + LOCKOUT_MINUTES * 60_000) : null,
      });
      await audit({
        action: "auth.login_failed",
        actor: { uid: ref.id, email: String(snap.get("email")), role: snap.get("role") },
        clientId: (snap.get("clientId") as string) || null,
        targetType: "user",
        targetId: ref.id,
        summary: `Failed sign-in for ${snap.get("email")}${lock ? ` — account locked for ${LOCKOUT_MINUTES} minutes` : ` (${failed}/${MAX_FAILED_LOGINS})`}`,
        request,
      });
    }
    throw fail(401, INVALID, "invalid_credentials");
  }

  const result = await loadSessionUser(ref.id);
  if (!result.ok) {
    const profile = await getUser(ref.id);
    await audit({
      action: "auth.login_blocked",
      actor: profile ? { uid: profile.uid, email: profile.email, role: profile.role } : null,
      clientId: profile?.clientId ?? null,
      targetType: "user",
      targetId: ref.id,
      summary: `Sign-in blocked (${result.reason}) for ${profile?.email ?? email}`,
      request,
    });
    throw fail(403, BLOCKED_MESSAGES[result.reason] ?? "Access denied.", result.reason);
  }

  const user = result.user;
  const { token, maxAge } = await createSession(user.uid, requestMeta(request));
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });

  await ref.update({ lastLoginAt: FieldValue.serverTimestamp(), failedLogins: 0, lockedUntil: null });
  await audit({
    action: "auth.login",
    actor: user,
    clientId: user.clientId,
    targetType: "user",
    targetId: user.uid,
    summary: `${user.email} signed in`,
    request,
  });

  const redirectTo = user.role === "client" ? (user.needsAcceptance ? "/accept" : "/portal") : "/admin";
  return NextResponse.json({ ok: true, redirect: redirectTo });
});

/** DELETE /api/auth/session — sign out: delete this session and clear the cookie. */
export const DELETE = handler(async (request: Request) => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  store.delete(SESSION_COOKIE);
  if (token) {
    const uid = await sessionUid(token);
    await deleteSession(token);
    const profile = uid ? await getUser(uid) : null;
    if (profile) {
      await audit({
        action: "auth.logout",
        actor: profile,
        clientId: profile.clientId,
        targetType: "user",
        targetId: profile.uid,
        summary: `${profile.email} signed out`,
        request,
      });
    }
  }
  return NextResponse.json({ ok: true });
});
