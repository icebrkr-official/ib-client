import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/session";
import { adminScope, scopedDocuments, scopedUsers, usersByClient } from "@/lib/server/admin";
import { env } from "@/lib/server/env";
import { PageHeader } from "@/components/ui/primitives";
import { UploadDocumentButton } from "@/components/admin/document-forms";
import { AdminDocumentsTable } from "./documents-table";

export const metadata: Metadata = { title: "Documents" };

export default async function AdminDocumentsPage() {
  const user = await requireAdmin();
  const { clients } = await adminScope(user);
  const [docs, users] = await Promise.all([scopedDocuments(clients), scopedUsers(user)]);
  const opts = clients.filter((c) => c.status === "active").map((c) => ({ id: c.id, name: c.name }));

  return (
    <>
      <PageHeader
        title="Documents"
        description="Upload, version and control access to client documents."
        actions={<UploadDocumentButton clients={opts} users={usersByClient(users)} maxMb={env.maxUploadMb} />}
      />
      <AdminDocumentsTable docs={docs} clients={clients.map((c) => ({ id: c.id, name: c.name }))} maxMb={env.maxUploadMb} />
    </>
  );
}
