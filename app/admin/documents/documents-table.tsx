"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FileText, Lock, Search } from "lucide-react";
import { Badge, Card, EmptyState, Input, Select, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { DocIcon, DownloadButton } from "@/components/documents";
import { ReplaceFileButton } from "@/components/admin/document-forms";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/constants";
import { formatBytes, formatDate } from "@/lib/format";
import type { PortalDocument } from "@/lib/types";

export function AdminDocumentsTable({ docs, clients, maxMb }: { docs: PortalDocument[]; clients: { id: string; name: string }[]; maxMb: number }) {
  const [q, setQ] = useState("");
  const [client, setClient] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("active");
  const names = Object.fromEntries(clients.map((c) => [c.id, c.name]));

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return docs.filter(
      (d) =>
        (!client || d.clientId === client) &&
        (!category || d.category === category) &&
        (!status || d.status === status) &&
        (!t || `${d.title} ${d.description} ${d.latest?.fileName ?? ""}`.toLowerCase().includes(t)),
    );
  }, [docs, q, client, category, status]);

  return (
    <Card>
      <div className="flex flex-col gap-3 border-b border-slate-100 p-3 lg:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search documents…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search documents" />
        </div>
        <Select className="lg:w-48" value={client} onChange={(e) => setClient(e.target.value)} aria-label="Client filter">
          <option value="">All clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select className="lg:w-44" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category filter">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </Select>
        <Select className="lg:w-36" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
          <option value="active">Active</option>
          <option value="archived">Archived</option>
          <option value="">All</option>
        </Select>
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={<FileText className="size-6" />} title="No documents found" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Document</Th>
              <Th>Client</Th>
              <Th>Category</Th>
              <Th>Version</Th>
              <Th>Access</Th>
              <Th>Updated</Th>
              <Th className="text-right">
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50/60">
                <Td label="Document">
                  <div className="flex items-center gap-3">
                    <DocIcon mime={d.latest?.mimeType} interactive={d.interactive} />
                    <div className="min-w-0">
                      <Link href={`/admin/documents/${d.id}`} className="font-medium text-slate-900 hover:text-brand-700">
                        {d.title}
                      </Link>
                      <span className="block max-w-[18rem] truncate text-xs text-slate-500">
                        {d.latest?.fileName} · {formatBytes(d.latest?.size ?? 0)}
                      </span>
                    </div>
                  </div>
                </Td>
                <Td label="Client" className="text-xs">{names[d.clientId] ?? "—"}</Td>
                <Td label="Category">
                  <Badge tone="blue">{CATEGORY_LABELS[d.category]}</Badge>
                </Td>
                <Td label="Version">v{d.currentVersion}</Td>
                <Td label="Access" className="text-xs">
                  {d.access.mode === "all" ? (
                    "All users"
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <Lock className="size-3" /> {d.access.userIds.length} user(s)
                    </span>
                  )}
                  {d.status === "archived" && (
                    <span className="ml-2">
                      <StatusBadge status="archived" />
                    </span>
                  )}
                </Td>
                <Td label="Updated" className="whitespace-nowrap text-xs">{formatDate(d.updatedAt)}</Td>
                <Td label="Actions">
                  <div className="flex justify-end gap-2">
                    {d.interactive && <ReplaceFileButton doc={d} maxMb={maxMb} size="sm" variant="secondary" />}
                    <DownloadButton documentId={d.id} />
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
