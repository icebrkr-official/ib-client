import "server-only";
import { listAdmins, listAllUsers, listClientsFor, listDocumentsForClients } from "./data";
import type { Client, PortalDocument, PortalUser, SessionUser } from "@/lib/types";

/** Everything an administrator is allowed to manage. */
export async function adminScope(user: SessionUser) {
  const clients = await listClientsFor(user.uid, user.role);
  return { clients, clientIds: clients.map((c) => c.id) };
}

/** Super admins see every account; admins see every client user (admin accounts are managed by super admins). */
export async function scopedUsers(user: SessionUser): Promise<PortalUser[]> {
  const all = await listAllUsers();
  return user.role === "super_admin" ? all : all.filter((u) => u.role === "client");
}

export async function scopedDocuments(clients: Client[]): Promise<PortalDocument[]> {
  return listDocumentsForClients(clients.map((c) => c.id));
}

export { listAdmins };

/** Minimal client-user directory per client, used for access pickers. */
export function usersByClient(users: PortalUser[]) {
  const map: Record<string, { uid: string; name: string; email: string; status: string }[]> = {};
  for (const u of users) {
    if (u.role !== "client" || !u.clientId) continue;
    (map[u.clientId] ??= []).push({ uid: u.uid, name: u.displayName, email: u.email, status: u.status });
  }
  return map;
}
