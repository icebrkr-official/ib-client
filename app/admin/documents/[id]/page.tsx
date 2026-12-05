import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, Send } from "lucide-react";
import { requireAdmin } from "@/lib/server/session";
import { canManageClient } from "@/lib/server/access";
import { getDocument, listUsersByClient, listVersions } from "@/lib/server/data";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { toAudit } from "@/lib/server/data";
import { env } from "@/lib/server/env";
import { Badge, ButtonLink, Card, CardHeader, EmptyState, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { DocumentManager } from "@/components/admin/document-forms";
import { DocumentPreview } from "@/components/document-preview";
import { VersionHistory } from "@/components/version-history";
import { AuditTable } from "@/components/admin/audit-table";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Document" };

export default async function AdminDocumentPage({ params }: PageProps<"/admin/documents/[id]">) {
  const { id } = await params;
  const user = await requireAdmin();
  const doc = await getDocument(id);
  const client = doc ? await canManageClient(user, doc.clientId) : null;
  if (!doc || !client) notFound();

  const [versions, users, history] = await Promise.all([
    listVersions(id),
    listUsersByClient(doc.clientId),
    // Single-field equality query (no composite index needed); sorted in memory.
    db().collection(COLLECTIONS.auditLogs).where("targetId", "==", id).limit(200).get(),
  ]);
  const events = history.docs
    .map(toAudit)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 25);
  const pickerUsers = users.filter((u) => u.role === "client").map((u) => ({ uid: u.uid, name: u.displayName, email: u.email, status: u.status }));
  const allowed = doc.access.mode === "all" ? null : users.filter((u) => doc.access.userIds.includes(u.uid));

  return (
    <div className="space-y-6">
      <Link href="/admin/documents" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Documents
      </Link>
      <PageHeader
        title={doc.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Link href={`/admin/clients/${client.id}`} className="font-medium text-brand-700 hover:underline">
              {client.name}
            </Link>
            <Badge tone="blue">{CATEGORY_LABELS[doc.category]}</Badge>
            {doc.interactive && <Badge tone="accent">Interactive deliverable</Badge>}
            <StatusBadge status={doc.status} />
            <span>v{doc.currentVersion} · updated {formatDate(doc.updatedAt)}</span>
          </span>
        }
        actions={
          <ButtonLink href={`/admin/updates?client=${client.id}&document=${doc.id}`} variant="accent">
            <Send className="size-4" /> Send update
          </ButtonLink>
        }
      />
      <DocumentManager doc={doc} users={pickerUsers} maxMb={env.maxUploadMb} />
      {doc.description && <p className="max-w-3xl whitespace-pre-line text-sm text-slate-600">{doc.description}</p>}

      <Card className="p-4 text-sm">
        <span className="font-medium text-slate-800">Access: </span>
        {allowed === null ? (
          <span className="text-slate-600">All users of {client.name}</span>
        ) : (
          <span className="inline-flex flex-wrap items-center gap-1 text-slate-600">
            <Lock className="size-3.5 text-amber-600" /> {allowed.map((u) => u.displayName).join(", ") || "No users"}
          </span>
        )}
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="Preview (latest version)" description="Exactly what authorised client users see." />
        <DocumentPreview doc={doc} uid={user.uid} />
      </Card>

      <VersionHistory docId={doc.id} versions={versions} current={doc.currentVersion} showUploader />

      <Card>
        <CardHeader title="Document activity" description="Uploads, changes, views and downloads." />
        {events.length ? <AuditTable entries={events} clientNames={{ [client.id]: client.name }} compact /> : <EmptyState title="No activity yet" />}
      </Card>
    </div>
  );
}
