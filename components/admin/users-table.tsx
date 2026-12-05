"use client";

import { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import { Badge, Card, EmptyState, Input, Select, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { UserActions } from "./user-forms";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { PortalUser } from "@/lib/types";

type ClientOption = { id: string; name: string };

export function UsersTable({
  users,
  clients,
  isSuper,
  selfUid,
  superEmail,
  legalVersions,
  showClient = true,
  showFilters = true,
}: {
  users: PortalUser[];
  clients: ClientOption[];
  isSuper: boolean;
  selfUid: string;
  superEmail: string;
  legalVersions: { nda: number; terms: number };
  showClient?: boolean;
  showFilters?: boolean;
}) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [client, setClient] = useState("");
  const names = Object.fromEntries(clients.map((c) => [c.id, c.name]));

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!role || u.role === role) &&
        (!status || u.status === status) &&
        (!client || u.clientId === client) &&
        (!t || `${u.displayName} ${u.email} ${u.title}`.toLowerCase().includes(t)),
    );
  }, [users, q, role, status, client]);

  return (
    <Card>
      {showFilters && (
        <div className="flex flex-col gap-3 border-b border-slate-100 p-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search by name, email or title…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
          </div>
          {isSuper && (
            <Select className="lg:w-40" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role filter">
              <option value="">All roles</option>
              {Object.entries(ROLE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          )}
          {showClient && (
            <Select className="lg:w-48" value={client} onChange={(e) => setClient(e.target.value)} aria-label="Client filter">
              <option value="">All clients</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
          <Select className="lg:w-36" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="disabled">Inactive</option>
          </Select>
        </div>
      )}
      {shown.length === 0 ? (
        <EmptyState icon={<Users className="size-6" />} title="No users found" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>User</Th>
              <Th>Role</Th>
              {showClient && <Th>Client</Th>}
              <Th>Status</Th>
              <Th>NDA &amp; Terms</Th>
              <Th>Last sign-in</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((u) => {
              const accepted = u.ndaAcceptedVersion === legalVersions.nda && u.termsAcceptedVersion === legalVersions.terms;
              const prot = u.email.toLowerCase() === superEmail;
              return (
                <tr key={u.uid} className="hover:bg-slate-50/60">
                  <Td label="User">
                    <span className="block font-medium text-slate-900">{u.displayName}</span>
                    <span className="block text-xs text-slate-500">
                      {u.email}
                      {u.title && ` · ${u.title}`}
                    </span>
                  </Td>
                  <Td label="Role">
                    <Badge tone={u.role === "client" ? "slate" : u.role === "admin" ? "blue" : "violet"}>{ROLE_LABELS[u.role]}</Badge>
                  </Td>
                  {showClient && <Td label="Client" className="text-xs">{u.clientId ? names[u.clientId] ?? "—" : "—"}</Td>}
                  <Td label="Status">
                    <StatusBadge status={u.status} />
                  </Td>
                  <Td label="NDA & Terms" className="text-xs">
                    {u.role !== "client" ? (
                      <span className="text-slate-400">n/a</span>
                    ) : accepted ? (
                      <span className="text-emerald-700" title={`Accepted ${formatDateTime(u.acceptedAt)}`}>
                        Accepted · {formatDateTime(u.acceptedAt)}
                      </span>
                    ) : (
                      <Badge tone="amber">{u.ndaAcceptedVersion ? "Re-acceptance due" : "Pending"}</Badge>
                    )}
                  </Td>
                  <Td label="Last sign-in" className="whitespace-nowrap text-xs">{formatDateTime(u.lastLoginAt)}</Td>
                  <Td label="Actions">
                    <UserActions user={u} clients={clients} isSuper={isSuper} isSelf={u.uid === selfUid} protectedAccount={prot} />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
