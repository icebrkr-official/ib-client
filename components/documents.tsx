"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  Download,
  Eye,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Presentation,
  Search,
  MonitorPlay,
} from "lucide-react";
import { downloadDocument } from "@/lib/client/api";
import { docHref } from "@/lib/links";
import { useToast } from "./ui/toast";
import { Badge, Button, Card, EmptyState, Input, Select, cx } from "./ui/primitives";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/constants";
import { formatBytes, formatDate } from "@/lib/format";
import type { PortalDocument } from "@/lib/types";

export function DocIcon({ mime, interactive, className }: { mime?: string; interactive?: boolean; className?: string }) {
  const cls = cx("size-5", className);
  if (interactive) return <MonitorPlay className={cx(cls, "text-accent-600")} />;
  if (!mime) return <FileText className={cls} />;
  if (mime.startsWith("image/")) return <FileImage className={cx(cls, "text-violet-600")} />;
  if (mime.includes("sheet") || mime.includes("excel") || mime === "text/csv") return <FileSpreadsheet className={cx(cls, "text-emerald-600")} />;
  if (mime.includes("presentation") || mime.includes("powerpoint")) return <Presentation className={cx(cls, "text-orange-600")} />;
  if (mime.includes("zip")) return <FileArchive className={cx(cls, "text-amber-600")} />;
  if (mime === "application/pdf") return <FileText className={cx(cls, "text-red-600")} />;
  return <FileText className={cx(cls, "text-brand-600")} />;
}

export function DownloadButton({ documentId, version, size = "sm", label = "Download", variant = "secondary" }: {
  documentId: string;
  version?: number;
  size?: "sm" | "md";
  label?: string;
  variant?: "secondary" | "primary" | "ghost";
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size={size}
      variant={variant}
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await downloadDocument(documentId, version);
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {!busy && <Download className="size-3.5" />} {label}
    </Button>
  );
}

/** Searchable, filterable, sortable document library grouped by category (client view). */
export function DocumentBrowser({ documents, initialCategory = "" }: { documents: PortalDocument[]; initialCategory?: string }) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState<"recent" | "name">("recent");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return documents
      .filter((d) => !category || d.category === category)
      .filter((d) => !term || `${d.title} ${d.description} ${d.latest?.fileName ?? ""}`.toLowerCase().includes(term))
      .sort((a, b) => (sort === "name" ? a.title.localeCompare(b.title) : (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")));
  }, [documents, q, category, sort]);

  const groups = CATEGORIES.map((c) => ({ c, docs: filtered.filter((d) => d.category === c) })).filter((g) => g.docs.length);

  return (
    <div className="space-y-5">
      <Card className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input placeholder="Search documents…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search documents" />
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-48" aria-label="Filter by category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </Select>
        <Button variant="secondary" onClick={() => setSort(sort === "recent" ? "name" : "recent")} className="sm:w-40">
          <ArrowDownUp className="size-4" /> {sort === "recent" ? "Newest first" : "A → Z"}
        </Button>
      </Card>

      {groups.length === 0 ? (
        <Card>
          <EmptyState icon={<FileText className="size-6" />} title="No documents found" description={documents.length ? "Try a different search or category." : "Documents shared with you will appear here."} />
        </Card>
      ) : (
        groups.map(({ c, docs }) => (
          <section key={c}>
            <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {CATEGORY_LABELS[c]} <span className="rounded-full bg-slate-200 px-1.5 text-[10px] text-slate-600">{docs.length}</span>
            </h2>
            <Card className="divide-y divide-slate-100">
              {docs.map((d) => (
                <DocumentRow key={d.id} doc={d} />
              ))}
            </Card>
          </section>
        ))
      )}
    </div>
  );
}

export function DocumentRow({ doc, base = "portal", extra }: { doc: PortalDocument; base?: "portal" | "admin"; extra?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="mt-0.5 rounded-lg bg-slate-50 p-2 ring-1 ring-slate-200">
          <DocIcon mime={doc.latest?.mimeType} interactive={doc.interactive} />
        </div>
        <div className="min-w-0">
          <Link href={docHref(doc, base)} className="font-medium text-slate-900 hover:text-brand-700">
            {doc.title}
          </Link>
          {doc.description && <p className="line-clamp-1 text-sm text-slate-500">{doc.description}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>v{doc.currentVersion}</span>
            <span>Updated {formatDate(doc.latest?.uploadedAt ?? doc.updatedAt)}</span>
            {doc.latest && <span>{formatBytes(doc.latest.size)}</span>}
            {doc.interactive && <Badge tone="accent">Interactive</Badge>}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 pl-12 sm:pl-0">
        {extra}
        <Link
          href={docHref(doc, base)}
          className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 shadow-sm hover:bg-slate-50"
        >
          <Eye className="size-3.5" /> {doc.interactive ? "Open" : "View"}
        </Link>
        {/* Interactive HTML deliverables are view-only for clients. */}
        {!(base === "portal" && doc.interactive) && <DownloadButton documentId={doc.id} />}
      </div>
    </div>
  );
}
