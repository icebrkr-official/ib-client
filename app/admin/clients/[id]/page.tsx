import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Send, UserRound } from "lucide-react";
import { requireAdmin } from "@/lib/server/session";
import { canManageClient } from "@/lib/server/access";
import { listAdmins, usersByClient } from "@/lib/server/admin";
import { getLegalSettings, listDocumentsByClient, listNotificationsForClients, listUsersByClient } from "@/lib/server/data";
import { env } from "@/lib/server/env";
import { ButtonLink, Card, CardHeader, EmptyState, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { ClientFormButton, ClientStatusButton } from "@/components/admin/client-form";
import { CreateUserButton } from "@/components/admin/user-forms";
import { ReplaceFileButton, UploadDocumentButton } from "@/components/admin/document-forms";
import { UsersTable } from "@/components/admin/users-table";
import { DocumentRow } from "@/components/documents";
import { ProjectSummary } from "@/components/project-status";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Client" };

export default async function ClientDetailPage({ params }: PageProps<"/admin/clients/[id]">) {
  const { id } = await params;
  const user = await requireAdmin();
  const client = await canManageClient(user, id);
  if (!client) notFound();
  const isSuper = user.role === "super_admin";

  const [users, docs, updates, legal, admins] = await Promise.all([
    listUsersByClient(id),
    listDocumentsByClient(id),
    listNotificationsForClients([id], 10),
    getLegalSettings(),
    isSuper ? listAdmins() : Promise.resolve([]),
  ]);
  const clientOpt = [{ id: client.id, name: client.name }];
  const assigned = admins.filter((a) => client.adminIds.includes(a.uid));

  return (
    <div className="space-y-6">
      <Link href="/admin/clients" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Clients
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {client.name} <StatusBadge status={client.status} />
          </span>
        }
        description={client.industry || undefined}
        actions={
          <>
            <ClientFormButton client={client} canAssign={isSuper} admins={admins.filter((a) => a.status === "active").map((a) => ({ uid: a.uid, name: a.displayName, email: a.email }))} />
            {isSuper && <ClientStatusButton client={client} />}
            <ButtonLink href={`/admin/updates?client=${client.id}`} variant="accent">
              <Send className="size-4" /> Send update
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Project" />
          <div className="p-5">
            <ProjectSummary project={client.project} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Details" />
          <dl className="space-y-3 p-5 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Primary contact</dt>
              <dd className="flex items-center gap-1.5 text-slate-800">
                <UserRound className="size-3.5 text-slate-400" /> {client.contactName || "—"}
              </dd>
              {client.contactEmail && (
                <dd className="flex items-center gap-1.5 text-slate-500">
                  <Mail className="size-3.5 text-slate-400" /> {client.contactEmail}
                </dd>
              )}
            </div>
            <div>
              <dt className="text-xs text-slate-500">Welcome message</dt>
              <dd className="whitespace-pre-line text-slate-700">{client.welcomeMessage || "—"}</dd>
            </div>
            {isSuper && (
              <div>
                <dt className="text-xs text-slate-500">Account managers</dt>
                <dd className="text-slate-700">{assigned.length ? assigned.map((a) => a.displayName).join(", ") : "—"}</dd>
              </div>
            )}
          </dl>
        </Card>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Users ({users.length})</h2>
          <CreateUserButton clients={clientOpt} isSuper={false} defaultClientId={client.id} />
        </div>
        <UsersTable
          users={users}
          clients={clientOpt}
          isSuper={isSuper}
          selfUid={user.uid}
          superEmail={env.superAdminEmail}
          legalVersions={{ nda: legal.nda.version, terms: legal.terms.version }}
          showClient={false}
          showFilters={users.length > 8}
        />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Documents ({docs.length})</h2>
          <UploadDocumentButton clients={clientOpt} users={usersByClient(users)} defaultClientId={client.id} maxMb={env.maxUploadMb} />
        </div>
        <Card className="divide-y divide-slate-100">
          {docs.length === 0 ? (
            <EmptyState title="No documents yet" description="Upload proposals, plans and deliverables for this client." />
          ) : (
            docs.map((d) => (
              <div key={d.id} className={d.status === "archived" ? "opacity-60" : undefined}>
                <DocumentRow doc={d} base="admin" extra={d.interactive ? <ReplaceFileButton doc={d} maxMb={env.maxUploadMb} size="sm" variant="secondary" /> : undefined} />
              </div>
            ))
          )}
        </Card>
      </section>

      <Card>
        <CardHeader title="Updates sent" />
        {updates.length === 0 ? (
          <EmptyState title="No updates sent yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {updates.map((u) => (
              <li key={u.id} className="px-5 py-3 text-sm">
                <p className="font-medium text-slate-900">{u.title}</p>
                <p className="text-xs text-slate-500">
                  {formatDateTime(u.createdAt)} · {u.createdByEmail} · {u.recipientIds.length} recipient(s) · read by {u.readBy.length}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
