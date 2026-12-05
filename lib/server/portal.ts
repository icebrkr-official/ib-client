import "server-only";
import { clientCanSee } from "./access";
import { getClient, getDocument, listDocumentsByClient, listNotificationsForUser } from "./data";
import type { PortalDocument, SessionUser } from "@/lib/types";

/** Documents the signed-in client user may see (organisation + per-document access). */
export async function visibleDocuments(user: SessionUser): Promise<PortalDocument[]> {
  if (!user.clientId) return [];
  const docs = await listDocumentsByClient(user.clientId);
  return docs.filter((d) => clientCanSee(user, d));
}

export async function visibleDocument(user: SessionUser, id: string): Promise<PortalDocument | null> {
  const doc = await getDocument(id);
  return doc && clientCanSee(user, doc) ? doc : null;
}

export async function myClient(user: SessionUser) {
  return user.clientId ? getClient(user.clientId) : null;
}

export async function myNotifications(user: SessionUser, limit = 100) {
  return listNotificationsForUser(user.uid, limit);
}

export async function unreadCount(user: SessionUser) {
  const list = await listNotificationsForUser(user.uid, 500);
  return list.filter((n) => !n.readBy.includes(user.uid)).length;
}
