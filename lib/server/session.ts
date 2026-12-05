import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { sessionUid } from "./auth";
import { SESSION_COOKIE, env } from "./env";
import { getClient, getLegalSettings, getUser } from "./data";
import type { SessionUser } from "@/lib/types";

export type SessionResult =
  | { ok: true; user: SessionUser }
  | { ok: false; reason: "no_session" | "invalid" | "no_profile" | "disabled" | "client_disabled" };

/**
 * Resolves the signed-in user from the httpOnly session cookie. The session
 * is looked up in Firestore on every request (so revocation is immediate) and the
 * Firestore profile is the source of truth for role, status and client.
 * Wrapped in React `cache` so it runs once per request.
 */
export const resolveSession = cache(async (): Promise<SessionResult> => {
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!cookie) return { ok: false, reason: "no_session" };
  // Session validation reads the clock (expiry); keep it out of any prerender.
  await io();

  const uid = await sessionUid(cookie);
  if (!uid) return { ok: false, reason: "invalid" };
  return loadSessionUser(uid);
});

export async function loadSessionUser(uid: string): Promise<SessionResult> {
  const profile = await getUser(uid);
  if (!profile) return { ok: false, reason: "no_profile" };
  if (profile.status !== "active") return { ok: false, reason: "disabled" };

  let clientName: string | null = null;
  let needsAcceptance = false;
  if (profile.role === "client") {
    const client = profile.clientId ? await getClient(profile.clientId) : null;
    if (!client || client.status !== "active") return { ok: false, reason: "client_disabled" };
    clientName = client.name;
    const legal = await getLegalSettings();
    needsAcceptance =
      profile.ndaAcceptedVersion !== legal.nda.version ||
      profile.termsAcceptedVersion !== legal.terms.version;
  }

  // The configured super admin email can never lose super admin rights.
  const role = profile.email.toLowerCase() === env.superAdminEmail ? "super_admin" : profile.role;

  return {
    ok: true,
    user: {
      uid: profile.uid,
      email: profile.email,
      displayName: profile.displayName,
      role,
      status: profile.status,
      clientId: role === "client" ? profile.clientId : null,
      clientName,
      needsAcceptance,
    },
  };
}

/* ----------------------------------------------- guards for Server Components */

export async function requireUser(): Promise<SessionUser> {
  const s = await resolveSession();
  if (!s.ok) redirect(s.reason === "no_session" ? "/login" : `/login?error=${s.reason}`);
  return s.user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role === "client") redirect("/portal");
  return user;
}

export async function requireSuperAdmin(): Promise<SessionUser> {
  const user = await requireAdmin();
  if (user.role !== "super_admin") redirect("/admin");
  return user;
}

/** Client users who have accepted the current NDA and Terms. */
export async function requireClient(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "client") redirect("/admin");
  if (user.needsAcceptance) redirect("/accept");
  return user;
}
