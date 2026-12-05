import "server-only";
import { FieldValue, type DocumentSnapshot, type Query } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "./firebase-admin";
import { iso, num, str, strArr } from "./serialize";
import { DEFAULT_NDA, DEFAULT_TERMS } from "./legal-defaults";
import type {
  Acceptance,
  AuditEntry,
  Client,
  DocumentCategory,
  DocumentVersion,
  LegalSettings,
  PortalDocument,
  PortalNotification,
  PortalUser,
  ProjectStatus,
  Role,
} from "@/lib/types";

/* ------------------------------------------------------------------ mappers */

export function toClient(snap: DocumentSnapshot): Client {
  const d = snap.data() ?? {};
  const p = (d.project ?? {}) as Record<string, unknown>;
  return {
    id: snap.id,
    name: str(d.name),
    industry: str(d.industry),
    contactName: str(d.contactName),
    contactEmail: str(d.contactEmail),
    status: d.status === "disabled" ? "disabled" : "active",
    welcomeMessage: str(d.welcomeMessage),
    adminIds: strArr(d.adminIds),
    project: {
      name: str(p.name),
      status: (str(p.status, "planning") as ProjectStatus) || "planning",
      phase: str(p.phase),
      progress: Math.min(100, Math.max(0, num(p.progress))),
      startDate: (p.startDate as string) || null,
      targetDate: (p.targetDate as string) || null,
      summary: str(p.summary),
    },
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

export function toUser(snap: DocumentSnapshot): PortalUser {
  const d = snap.data() ?? {};
  return {
    uid: snap.id,
    email: str(d.email),
    displayName: str(d.displayName) || str(d.email),
    role: (["super_admin", "admin", "client"].includes(d.role) ? d.role : "client") as Role,
    status: d.status === "disabled" ? "disabled" : "active",
    clientId: (d.clientId as string) || null,
    title: str(d.title),
    ndaAcceptedVersion: typeof d.ndaAcceptedVersion === "number" ? d.ndaAcceptedVersion : null,
    termsAcceptedVersion: typeof d.termsAcceptedVersion === "number" ? d.termsAcceptedVersion : null,
    acceptedAt: iso(d.acceptedAt),
    lastLoginAt: iso(d.lastLoginAt),
    createdAt: iso(d.createdAt),
  };
}

export function toDocument(snap: DocumentSnapshot): PortalDocument {
  const d = snap.data() ?? {};
  const l = d.latest as Record<string, unknown> | undefined;
  const a = (d.access ?? {}) as Record<string, unknown>;
  return {
    id: snap.id,
    clientId: str(d.clientId),
    title: str(d.title),
    description: str(d.description),
    category: (str(d.category, "other") as DocumentCategory) || "other",
    status: d.status === "archived" ? "archived" : "active",
    interactive: d.interactive === true,
    currentVersion: num(d.currentVersion, 1),
    latest: l
      ? {
          version: num(l.version, 1),
          fileName: str(l.fileName),
          mimeType: str(l.mimeType),
          size: num(l.size),
          uploadedAt: iso(l.uploadedAt),
          uploadedBy: str(l.uploadedBy),
        }
      : null,
    access: {
      mode: a.mode === "restricted" ? "restricted" : "all",
      userIds: strArr(a.userIds),
    },
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

export function toVersion(snap: DocumentSnapshot): DocumentVersion {
  const d = snap.data() ?? {};
  return {
    version: num(d.version, 1),
    fileName: str(d.fileName),
    mimeType: str(d.mimeType),
    size: num(d.size),
    sha256: str(d.sha256),
    note: str(d.note),
    uploadedAt: iso(d.uploadedAt),
    uploadedBy: str(d.uploadedBy),
    uploadedByEmail: str(d.uploadedByEmail),
  };
}

export function toNotification(snap: DocumentSnapshot): PortalNotification {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    clientId: str(d.clientId),
    title: str(d.title),
    message: str(d.message),
    documentId: (d.documentId as string) || null,
    documentTitle: (d.documentTitle as string) || null,
    createdAt: iso(d.createdAt),
    createdByEmail: str(d.createdByEmail),
    recipientIds: strArr(d.recipientIds),
    readBy: strArr(d.readBy),
    emailSent: num(d.emailSent),
    emailFailed: num(d.emailFailed),
  };
}

export function toAudit(snap: DocumentSnapshot): AuditEntry {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    action: str(d.action),
    actorUid: (d.actorUid as string) || null,
    actorEmail: (d.actorEmail as string) || null,
    actorRole: (d.actorRole as Role) || null,
    clientId: (d.clientId as string) || null,
    targetType: (d.targetType as string) || null,
    targetId: (d.targetId as string) || null,
    summary: str(d.summary),
    ip: (d.ip as string) || null,
    userAgent: (d.userAgent as string) || null,
    createdAt: iso(d.createdAt),
  };
}

function toAcceptance(snap: DocumentSnapshot): Acceptance {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    uid: str(d.uid),
    email: str(d.email),
    displayName: str(d.displayName),
    clientId: (d.clientId as string) || null,
    ndaVersion: num(d.ndaVersion),
    termsVersion: num(d.termsVersion),
    acceptedAt: iso(d.acceptedAt),
    ip: (d.ip as string) || null,
  };
}

const byDateDesc = <T,>(get: (x: T) => string | null) => (a: T, b: T) =>
  (get(b) ?? "").localeCompare(get(a) ?? "");

/* ------------------------------------------------------------------ clients */

export async function getClient(id: string): Promise<Client | null> {
  if (!id || id.includes("/")) return null;
  const snap = await db().collection(COLLECTIONS.clients).doc(id).get();
  return snap.exists ? toClient(snap) : null;
}

/** Clients visible to a user: every client for admins and super admins, none otherwise. */
export async function listClientsFor(_uid: string, role: Role): Promise<Client[]> {
  if (role !== "admin" && role !== "super_admin") return [];
  const snap = await db().collection(COLLECTIONS.clients).get();
  return snap.docs.map(toClient).sort((a, b) => a.name.localeCompare(b.name));
}

/* -------------------------------------------------------------------- users */

export async function getUser(uid: string): Promise<PortalUser | null> {
  if (!uid || uid.includes("/")) return null;
  const snap = await db().collection(COLLECTIONS.users).doc(uid).get();
  return snap.exists ? toUser(snap) : null;
}

export async function listUsersByClient(clientId: string): Promise<PortalUser[]> {
  const snap = await db().collection(COLLECTIONS.users).where("clientId", "==", clientId).get();
  return snap.docs.map(toUser).sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export async function listAdmins(): Promise<PortalUser[]> {
  const snap = await db()
    .collection(COLLECTIONS.users)
    .where("role", "in", ["admin", "super_admin"])
    .get();
  return snap.docs.map(toUser).sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export async function listAllUsers(): Promise<PortalUser[]> {
  const snap = await db().collection(COLLECTIONS.users).get();
  return snap.docs.map(toUser).sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/* ---------------------------------------------------------------- documents */

export async function getDocument(id: string): Promise<PortalDocument | null> {
  if (!id || id.includes("/")) return null;
  const snap = await db().collection(COLLECTIONS.documents).doc(id).get();
  return snap.exists ? toDocument(snap) : null;
}

export async function listDocumentsByClient(clientId: string): Promise<PortalDocument[]> {
  const snap = await db()
    .collection(COLLECTIONS.documents)
    .where("clientId", "==", clientId)
    .get();
  return snap.docs.map(toDocument).sort(byDateDesc((d) => d.updatedAt));
}

export async function listDocumentsForClients(clientIds: string[]): Promise<PortalDocument[]> {
  const out: PortalDocument[] = [];
  // Firestore "in" supports up to 30 values per query.
  for (let i = 0; i < clientIds.length; i += 30) {
    const chunk = clientIds.slice(i, i + 30);
    if (!chunk.length) continue;
    const snap = await db().collection(COLLECTIONS.documents).where("clientId", "in", chunk).get();
    out.push(...snap.docs.map(toDocument));
  }
  return out.sort(byDateDesc((d) => d.updatedAt));
}

export async function listVersions(docId: string): Promise<DocumentVersion[]> {
  const snap = await db()
    .collection(COLLECTIONS.documents)
    .doc(docId)
    .collection("versions")
    .orderBy("version", "desc")
    .get();
  return snap.docs.map(toVersion);
}

export async function getVersionRecord(docId: string, version: number) {
  const snap = await db()
    .collection(COLLECTIONS.documents)
    .doc(docId)
    .collection("versions")
    .doc(String(version))
    .get();
  if (!snap.exists) return null;
  return { ...toVersion(snap), blobId: str(snap.get("blobId")) };
}

/* ------------------------------------------------------------ notifications */

export async function listNotificationsForUser(uid: string, limit = 100) {
  const snap = await db()
    .collection(COLLECTIONS.notifications)
    .where("recipientIds", "array-contains", uid)
    .get();
  return snap.docs
    .map(toNotification)
    .sort(byDateDesc((n) => n.createdAt))
    .slice(0, limit);
}

export async function listNotificationsForClients(clientIds: string[] | "all", limit = 100) {
  let docs: DocumentSnapshot[] = [];
  if (clientIds === "all") {
    docs = (await db().collection(COLLECTIONS.notifications).orderBy("createdAt", "desc").limit(limit).get()).docs;
  } else {
    for (let i = 0; i < clientIds.length; i += 30) {
      const chunk = clientIds.slice(i, i + 30);
      if (!chunk.length) continue;
      docs.push(...(await db().collection(COLLECTIONS.notifications).where("clientId", "in", chunk).get()).docs);
    }
  }
  return docs.map(toNotification).sort(byDateDesc((n) => n.createdAt)).slice(0, limit);
}

/* -------------------------------------------------------------------- legal */

export async function getLegalSettings(): Promise<LegalSettings> {
  const ref = db().collection(COLLECTIONS.settings).doc("legal");
  const snap = await ref.get();
  if (!snap.exists) {
    const initial = {
      nda: { title: "Non-Disclosure Agreement", body: DEFAULT_NDA, version: 1, updatedAt: FieldValue.serverTimestamp(), updatedByEmail: "system" },
      terms: { title: "Terms and Conditions", body: DEFAULT_TERMS, version: 1, updatedAt: FieldValue.serverTimestamp(), updatedByEmail: "system" },
    };
    await ref.create(initial).catch(() => undefined); // another request may have created it first
    const fresh = await ref.get();
    return mapLegal(fresh.data() ?? {});
  }
  return mapLegal(snap.data() ?? {});
}

function mapLegal(d: Record<string, unknown>): LegalSettings {
  const m = (x: unknown, title: string) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return {
      title: str(o.title, title),
      body: str(o.body),
      version: num(o.version, 1),
      updatedAt: iso(o.updatedAt),
      updatedByEmail: str(o.updatedByEmail),
    };
  };
  return { nda: m(d.nda, "Non-Disclosure Agreement"), terms: m(d.terms, "Terms and Conditions") };
}

export async function listAcceptances(limit = 200): Promise<Acceptance[]> {
  const snap = await db()
    .collection(COLLECTIONS.acceptances)
    .orderBy("acceptedAt", "desc")
    .limit(limit)
    .get();
  return snap.docs.map(toAcceptance);
}

export async function listAcceptancesByClients(clientIds: string[], limit = 200): Promise<Acceptance[]> {
  const out: Acceptance[] = [];
  for (let i = 0; i < clientIds.length; i += 30) {
    const chunk = clientIds.slice(i, i + 30);
    if (!chunk.length) continue;
    const snap = await db().collection(COLLECTIONS.acceptances).where("clientId", "in", chunk).get();
    out.push(...snap.docs.map(toAcceptance));
  }
  return out.sort(byDateDesc((a) => a.acceptedAt)).slice(0, limit);
}

/* -------------------------------------------------------------------- audit */

export interface AuditQuery {
  clientIds: string[] | "all";
  action?: string;
  clientId?: string;
  before?: string; // ISO cursor
  limit?: number;
}

/**
 * Audit entries, newest first. Filtering by action or client uses the composite
 * indexes declared in firestore.indexes.json.
 */
export async function listAudit(q: AuditQuery): Promise<{ entries: AuditEntry[]; next: string | null }> {
  const limit = Math.min(q.limit ?? 50, 200);
  const scopedClient = q.clientId && (q.clientIds === "all" || q.clientIds.includes(q.clientId)) ? q.clientId : undefined;

  let query: Query = db().collection(COLLECTIONS.auditLogs);
  if (scopedClient) query = query.where("clientId", "==", scopedClient);
  else if (q.clientIds !== "all") {
    if (!q.clientIds.length) return { entries: [], next: null };
    query = query.where("clientId", "in", q.clientIds.slice(0, 30));
  }
  if (q.action) query = query.where("action", "==", q.action);
  query = query.orderBy("createdAt", "desc");
  if (q.before) query = query.startAfter(new Date(q.before));
  const snap = await query.limit(limit + 1).get();
  const entries = snap.docs.slice(0, limit).map(toAudit);
  const next = snap.docs.length > limit ? entries[entries.length - 1]?.createdAt ?? null : null;
  return { entries, next };
}

export async function countCollection(name: string, field?: string, value?: unknown) {
  let q: Query = db().collection(name);
  if (field) q = q.where(field, "==", value);
  const agg = await q.count().get();
  return agg.data().count;
}
