import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireClient } from "@/lib/server/session";
import { visibleDocument } from "@/lib/server/portal";
import { listVersions } from "@/lib/server/data";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { DownloadButton } from "@/components/documents";
import { DocumentPreview } from "@/components/document-preview";
import { VersionHistory } from "@/components/version-history";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Document" };

export default async function PortalDocumentPage({ params }: PageProps<"/portal/documents/[id]">) {
  const { id } = await params;
  const user = await requireClient();
  const doc = await visibleDocument(user, id);
  if (!doc) notFound();
  if (doc.interactive) redirect(`/portal/deliverables/${doc.id}`);
  const versions = await listVersions(doc.id);

  return (
    <div className="space-y-6">
      <Link href="/portal/documents" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Documents
      </Link>
      <PageHeader
        title={doc.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">{CATEGORY_LABELS[doc.category]}</Badge>
            <span>Version {doc.currentVersion}</span>·<span>Updated {formatDate(doc.latest?.uploadedAt ?? doc.updatedAt)}</span>
          </span>
        }
        actions={<DownloadButton documentId={doc.id} size="md" variant="primary" label="Download latest" />}
      />
      {doc.description && <p className="max-w-3xl whitespace-pre-line text-sm leading-relaxed text-slate-600">{doc.description}</p>}
      <Card className="overflow-hidden">
        <DocumentPreview doc={doc} uid={user.uid} />
      </Card>
      <VersionHistory docId={doc.id} versions={versions} current={doc.currentVersion} />
    </div>
  );
}
