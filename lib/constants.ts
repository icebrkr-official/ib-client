import type { DocumentCategory, ProjectStatus, Role } from "./types";

export const APP_NAME = "icebrkr Client Portal";

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  client: "Client User",
};

export const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  proposal: "Proposals",
  planning: "Planning",
  deliverable: "Deliverables",
  contract: "Contracts",
  report: "Reports",
  meeting_notes: "Meeting Notes",
  other: "Other",
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as DocumentCategory[];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: "Planning",
  in_progress: "In Progress",
  on_hold: "On Hold",
  completed: "Completed",
};

export const PROJECT_STATUSES = Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[];

/** Human readable labels for audit actions. */
export const AUDIT_LABELS: Record<string, string> = {
  "auth.login": "Signed in",
  "auth.logout": "Signed out",
  "auth.login_blocked": "Sign-in blocked",
  "auth.login_failed": "Failed sign-in",
  "legal.accepted": "Accepted NDA & Terms",
  "legal.updated": "Updated legal document",
  "client.created": "Created client",
  "client.updated": "Updated client",
  "client.activated": "Activated client",
  "client.deactivated": "Deactivated client",
  "user.created": "Created user",
  "user.updated": "Updated user",
  "user.role_changed": "Changed user role",
  "user.deactivated": "Deactivated user",
  "user.reactivated": "Reactivated user",
  "user.password_reset": "Issued password reset",
  "user.password_set": "Set password",
  "document.uploaded": "Uploaded document",
  "document.version_added": "Uploaded new version",
  "document.updated": "Updated document details",
  "document.access_changed": "Changed document access",
  "document.archived": "Archived document",
  "document.restored": "Restored document",
  "document.downloaded": "Downloaded document",
  "document.previewed": "Previewed document",
  "update.sent": "Sent update",
};

export const AUDIT_ACTIONS = Object.keys(AUDIT_LABELS);
