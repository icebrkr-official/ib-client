import type { PortalDocument } from "./types";

/** URL of a document's page in the client portal or admin console. */
export function docHref(doc: Pick<PortalDocument, "id" | "interactive">, base: "portal" | "admin") {
  if (base === "admin") return `/admin/documents/${doc.id}`;
  return doc.interactive ? `/portal/deliverables/${doc.id}` : `/portal/documents/${doc.id}`;
}
