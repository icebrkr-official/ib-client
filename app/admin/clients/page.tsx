import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/session";
import { adminScope, listAdmins, scopedDocuments, scopedUsers } from "@/lib/server/admin";
import { PageHeader } from "@/components/ui/primitives";
import { ClientFormButton } from "@/components/admin/client-form";
import { ClientsTable } from "./clients-table";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage() {
  const user = await requireAdmin();
  const isSuper = user.role === "super_admin";
  const { clients } = await adminScope(user);
  const [users, docs, admins] = await Promise.all([scopedUsers(user), scopedDocuments(clients), isSuper ? listAdmins() : Promise.resolve([])]);

  const rows = clients.map((c) => ({
    id: c.id,
    name: c.name,
    industry: c.industry,
    status: c.status,
    projectStatus: c.project.status,
    progress: c.project.progress,
    users: users.filter((u) => u.clientId === c.id && u.role === "client").length,
    documents: docs.filter((d) => d.clientId === c.id && d.status === "active").length,
    admins: c.adminIds.map((id) => admins.find((a) => a.uid === id)?.displayName).filter(Boolean) as string[],
    createdAt: c.createdAt,
  }));

  return (
    <>
      <PageHeader
        title="Clients"
        description="Client organisations and their private workspaces."
        actions={isSuper && <ClientFormButton admins={admins.filter((a) => a.status === "active").map((a) => ({ uid: a.uid, name: a.displayName, email: a.email }))} canAssign />}
      />
      <ClientsTable rows={rows} showAdmins={isSuper} />
    </>
  );
}
