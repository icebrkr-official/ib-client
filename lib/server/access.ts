import "server-only";
import { getClient } from "./data";
import type { Client, PortalDocument, SessionUser } from "@/lib/types";

/**
 * Can this user manage the given client? Every administrator (admin and super
 * admin) can access every client; client users never can. Super-admin-only
 * actions (client status, admin accounts, roles, legal texts) are checked
 * separately where they happen.
 */
export async function canManageClient(user: SessionUser, clientId: string): Promise<Client | null> {
  if (user.role !== "admin" && user.role !== "super_admin") return null;
  return getClient(clientId);
}

export async function managedClientIds(user: SessionUser): Promise<string[] | "all"> {
  return user.role === "admin" || user.role === "super_admin" ? "all" : [];
}

/** Client-side visibility of a document for a client user. */
export function clientCanSee(user: SessionUser, doc: PortalDocument): boolean {
  if (user.role !== "client" || !user.clientId) return false;
  if (doc.clientId !== user.clientId) return false;
  if (doc.status !== "active" || !doc.latest) return false;
  if (doc.access.mode === "restricted" && !doc.access.userIds.includes(user.uid)) return false;
  return true;
}

/** Full read access check for any role. */
export async function canReadDocument(user: SessionUser, doc: PortalDocument): Promise<boolean> {
  if (user.role === "client") return !user.needsAcceptance && clientCanSee(user, doc);
  return (await canManageClient(user, doc.clientId)) !== null;
}
