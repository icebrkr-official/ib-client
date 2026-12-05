import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ArrowRight, Building2, FileText, Send, Users } from "lucide-react";
import { requireAdmin } from "@/lib/server/session";
import { adminScope, scopedDocuments, scopedUsers } from "@/lib/server/admin";
import { getLegalSettings, listAudit, listNotificationsForClients } from "@/lib/server/data";
import { emailConfigured } from "@/lib/server/email";
import { Card, CardHeader, EmptyState, PageHeader, Stat, StatusBadge, ButtonLink } from "@/components/ui/primitives";
import { AuditTable } from "@/components/admin/audit-table";
import { ProgressBar } from "@/components/project-status";

export const metadata: Metadata = { title: "Admin dashboard" };

export default async function AdminDashboard() {
  const user = await requireAdmin();
  const { clients } = await adminScope(user);
  const scope = "all" as const; // every administrator can see every client
  const [users, docs, audit, updates, legal] = await Promise.all([
    scopedUsers(user),
    scopedDocuments(clients),
    listAudit({ clientIds: scope, limit: 8 }),
    listNotificationsForClients(scope, 50),
    getLegalSettings(),
  ]);
  const clientUsers = users.filter((u) => u.role === "client");
  const pending = clientUsers.filter(
    (u) => u.status === "active" && (u.ndaAcceptedVersion !== legal.nda.version || u.termsAcceptedVersion !== legal.terms.version),
  );
  const names = Object.fromEntries(clients.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${user.displayName.split(" ")[0]}`}
        description="Overview of every client workspace."
        actions={
          <ButtonLink href="/admin/updates">
            <Send className="size-4" /> Send update
          </ButtonLink>
        }
      />

      {!emailConfigured() && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p>
            <b>Email is not configured.</b> Set the SMTP_* environment variables to deliver invitations and update notifications. Portal notifications still work, and setup links are shown to you for manual delivery.
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Clients" value={clients.length} hint={`${clients.filter((c) => c.status === "active").length} active`} icon={<Building2 className="size-5" />} />
        <Stat label="Client users" value={clientUsers.length} hint={`${pending.length} awaiting NDA acceptance`} icon={<Users className="size-5" />} />
        <Stat label="Documents" value={docs.filter((d) => d.status === "active").length} hint={`${docs.filter((d) => d.status === "archived").length} archived`} icon={<FileText className="size-5" />} />
        <Stat label="Updates sent" value={updates.length >= 50 ? "50+" : updates.length} icon={<Send className="size-5" />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Client workspaces"
            action={
              <Link href="/admin/clients" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-800">
                Manage <ArrowRight className="size-3" />
              </Link>
            }
          />
          {clients.length === 0 ? (
            <EmptyState icon={<Building2 className="size-5" />} title="No clients yet" description={user.role === "super_admin" ? "Create your first client organisation." : "No clients are assigned to you yet."} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {clients.slice(0, 8).map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/clients/${c.id}`} className="block px-5 py-3 hover:bg-slate-50">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-slate-900">{c.name}</span>
                      <StatusBadge status={c.status === "active" ? c.project.status : "disabled"} />
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <ProgressBar value={c.project.progress} />
                      <span className="w-9 text-right text-xs text-slate-500">{c.project.progress}%</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader
            title="Recent activity"
            action={
              <Link href="/admin/audit" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-800">
                Audit log <ArrowRight className="size-3" />
              </Link>
            }
          />
          {audit.entries.length ? <AuditTable entries={audit.entries} clientNames={names} compact /> : <EmptyState title="No activity yet" />}
        </Card>
      </div>
    </div>
  );
}
