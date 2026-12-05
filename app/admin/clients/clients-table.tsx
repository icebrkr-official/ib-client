"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Search } from "lucide-react";
import { Card, EmptyState, Input, Select, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { ProgressBar } from "@/components/project-status";
import { formatDate } from "@/lib/format";

type Row = {
  id: string;
  name: string;
  industry: string;
  status: string;
  projectStatus: string;
  progress: number;
  users: number;
  documents: number;
  admins: string[];
  createdAt: string | null;
};

export function ClientsTable({ rows, showAdmins }: { rows: Row[]; showAdmins: boolean }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("name");
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows
      .filter((r) => (!status || r.status === status) && (!t || `${r.name} ${r.industry}`.toLowerCase().includes(t)))
      .sort((a, b) =>
        sort === "name" ? a.name.localeCompare(b.name) : sort === "progress" ? b.progress - a.progress : (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
      );
  }, [rows, q, status, sort]);

  return (
    <Card>
      <div className="flex flex-col gap-3 border-b border-slate-100 p-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search clients…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search clients" />
        </div>
        <Select className="sm:w-40" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="disabled">Inactive</option>
        </Select>
        <Select className="sm:w-44" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="name">Sort: Name</option>
          <option value="recent">Sort: Newest</option>
          <option value="progress">Sort: Progress</option>
        </Select>
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={<Building2 className="size-6" />} title="No clients found" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Client</Th>
              <Th>Status</Th>
              <Th>Project</Th>
              <Th>Users</Th>
              <Th>Documents</Th>
              {showAdmins && <Th>Account managers</Th>}
              <Th>Created</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <Td label="Client">
                  <Link href={`/admin/clients/${r.id}`} className="font-medium text-slate-900 hover:text-brand-700">
                    {r.name}
                  </Link>
                  {r.industry && <span className="block text-xs text-slate-500">{r.industry}</span>}
                </Td>
                <Td label="Status">
                  <StatusBadge status={r.status} />
                </Td>
                <Td label="Project" className="min-w-[10rem]">
                  <div className="flex items-center gap-2">
                    <ProgressBar value={r.progress} />
                    <span className="text-xs text-slate-500">{r.progress}%</span>
                  </div>
                  <span className="text-xs text-slate-500">
                    <StatusBadge status={r.projectStatus} />
                  </span>
                </Td>
                <Td label="Users">{r.users}</Td>
                <Td label="Documents">{r.documents}</Td>
                {showAdmins && <Td label="Account managers" className="text-xs">{r.admins.length ? r.admins.join(", ") : <span className="text-slate-400">—</span>}</Td>}
                <Td label="Created" className="whitespace-nowrap text-xs">{formatDate(r.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
