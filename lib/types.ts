// Shared, serialisable types used by both server and client code.
// Dates are ISO strings once they leave the data layer.

export type Role = "super_admin" | "admin" | "client";
export type AccountStatus = "active" | "disabled";

export type DocumentCategory =
  | "proposal"
  | "planning"
  | "deliverable"
  | "contract"
  | "report"
  | "meeting_notes"
  | "other";

export type ProjectStatus = "planning" | "in_progress" | "on_hold" | "completed";

export interface SessionUser {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  status: AccountStatus;
  clientId: string | null;
  clientName: string | null;
  needsAcceptance: boolean;
}

export interface ProjectInfo {
  name: string;
  status: ProjectStatus;
  phase: string;
  progress: number; // 0-100
  startDate: string | null;
  targetDate: string | null;
  summary: string;
}

export interface Client {
  id: string;
  name: string;
  industry: string;
  contactName: string;
  contactEmail: string;
  status: AccountStatus;
  welcomeMessage: string;
  adminIds: string[];
  project: ProjectInfo;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface PortalUser {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  status: AccountStatus;
  clientId: string | null;
  title: string;
  ndaAcceptedVersion: number | null;
  termsAcceptedVersion: number | null;
  acceptedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string | null;
}

export interface DocumentVersion {
  version: number;
  fileName: string;
  mimeType: string;
  size: number;
  sha256: string;
  note: string;
  uploadedAt: string | null;
  uploadedBy: string;
  uploadedByEmail: string;
}

export interface PortalDocument {
  id: string;
  clientId: string;
  title: string;
  description: string;
  category: DocumentCategory;
  status: "active" | "archived";
  interactive: boolean; // HTML deliverable rendered in a sandboxed viewer
  currentVersion: number;
  latest: Omit<DocumentVersion, "note" | "sha256" | "uploadedByEmail"> | null;
  access: { mode: "all" | "restricted"; userIds: string[] };
  createdAt: string | null;
  updatedAt: string | null;
}

export interface PortalNotification {
  id: string;
  clientId: string;
  title: string;
  message: string;
  documentId: string | null;
  documentTitle: string | null;
  createdAt: string | null;
  createdByEmail: string;
  recipientIds: string[];
  readBy: string[];
  emailSent: number;
  emailFailed: number;
}

export interface LegalDoc {
  title: string;
  body: string;
  version: number;
  updatedAt: string | null;
  updatedByEmail: string;
}

export interface LegalSettings {
  nda: LegalDoc;
  terms: LegalDoc;
}

export interface AuditEntry {
  id: string;
  action: string;
  actorUid: string | null;
  actorEmail: string | null;
  actorRole: Role | null;
  clientId: string | null;
  targetType: string | null;
  targetId: string | null;
  summary: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string | null;
}

export interface Acceptance {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  clientId: string | null;
  ndaVersion: number;
  termsVersion: number;
  acceptedAt: string | null;
  ip: string | null;
}
