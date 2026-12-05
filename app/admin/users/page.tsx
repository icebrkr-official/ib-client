import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/session";
import { adminScope, scopedUsers } from "@/lib/server/admin";
import { getLegalSettings } from "@/lib/server/data";
import { env } from "@/lib/server/env";
import { PageHeader } from "@/components/ui/primitives";
import { CreateUserButton } from "@/components/admin/user-forms";
import { UsersTable } from "@/components/admin/users-table";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const user = await requireAdmin();
  const isSuper = user.role === "super_admin";
  const { clients } = await adminScope(user);
  const [users, legal] = await Promise.all([scopedUsers(user), getLegalSettings()]);
  const opts = clients.map((c) => ({ id: c.id, name: c.name }));

  return (
    <>
      <PageHeader
        title="Users"
        description={isSuper ? "Administrators and client users across all organisations." : "Client users across all organisations. Admin accounts are managed by super admins."}
        actions={<CreateUserButton clients={opts} isSuper={isSuper} />}
      />
      <UsersTable
        users={users}
        clients={opts}
        isSuper={isSuper}
        selfUid={user.uid}
        superEmail={env.superAdminEmail}
        legalVersions={{ nda: legal.nda.version, terms: legal.terms.version }}
      />
    </>
  );
}
