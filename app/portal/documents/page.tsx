import type { Metadata } from "next";
import { requireClient } from "@/lib/server/session";
import { visibleDocuments } from "@/lib/server/portal";
import { PageHeader } from "@/components/ui/primitives";
import { DocumentBrowser } from "@/components/documents";

export const metadata: Metadata = { title: "Documents" };

export default async function PortalDocuments() {
  const user = await requireClient();
  const docs = await visibleDocuments(user);
  return (
    <>
      <PageHeader title="Documents" description={`All documents icebrkr has shared with ${user.clientName}. The latest version is always shown; earlier versions are available on each document's page.`} />
      <DocumentBrowser documents={docs} />
    </>
  );
}
