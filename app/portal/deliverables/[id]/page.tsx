import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireClient } from "@/lib/server/session";
import { visibleDocument } from "@/lib/server/portal";
import { createFileToken, fileUrl } from "@/lib/server/tokens";
import { Badge } from "@/components/ui/primitives";
import { DownloadButton } from "@/components/documents";
import { DeliverableViewer } from "@/components/deliverable-viewer";
import { SANDBOX } from "@/components/document-preview";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Deliverable" };

export default async function DeliverableViewerPage({ params }: PageProps<"/portal/deliverables/[id]">) {
  const { id } = await params;
  const user = await requireClient();
  const doc = await visibleDocument(user, id);
  if (!doc) notFound();
  if (!doc.interactive) redirect(`/portal/documents/${doc.id}`);

  const src = fileUrl(createFileToken({ d: doc.id, v: doc.currentVersion, u: user.uid, m: "inline" }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href="/portal/deliverables" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="size-4" /> Client Deliverables
          </Link>
          <h1 className="mt-1 truncate text-xl font-semibold tracking-tight text-slate-900">{doc.title}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Badge tone="accent">Interactive deliverable</Badge> Version {doc.currentVersion} · Updated {formatDate(doc.latest?.uploadedAt ?? doc.updatedAt)} · Confidential — shared under NDA
          </p>
        </div>
        <DownloadButton documentId={doc.id} label="Download HTML" />
      </div>
      <DeliverableViewer src={src} title={doc.title} sandbox={SANDBOX} />
    </div>
  );
}
