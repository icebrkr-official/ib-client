import { Badge, Table, Td, Th } from "@/components/ui/primitives";
import { AUDIT_LABELS, ROLE_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { AuditEntry } from "@/lib/types";

function tone(action: string) {
  if (action.startsWith("auth.login_blocked") || action === "auth.login_failed" || action.endsWith("deactivated") || action.endsWith("archived")) return "red" as const;
  if (action.startsWith("auth.")) return "slate" as const;
  if (action.startsWith("legal.")) return "violet" as const;
  if (action.startsWith("document.")) return "blue" as const;
  if (action.startsWith("update.")) return "accent" as const;
  return "green" as const;
}

export function AuditTable({ entries, clientNames, compact }: { entries: AuditEntry[]; clientNames: Record<string, string>; compact?: boolean }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>When</Th>
          <Th>Action</Th>
          <Th>Details</Th>
          <Th>User</Th>
          {!compact && <Th>Client</Th>}
          {!compact && <Th>IP</Th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {entries.map((e) => (
          <tr key={e.id} className="align-top">
            <Td label="When" className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(e.createdAt)}</Td>
            <Td label="Action">
              <Badge tone={tone(e.action)}>{AUDIT_LABELS[e.action] ?? e.action}</Badge>
            </Td>
            <Td label="Details" className="min-w-[16rem] text-sm">{e.summary}</Td>
            <Td label="User" className="text-xs">
              <span className="block text-slate-800">{e.actorEmail ?? "system"}</span>
              {e.actorRole && <span className="text-slate-400">{ROLE_LABELS[e.actorRole]}</span>}
            </Td>
            {!compact && <Td label="Client" className="whitespace-nowrap text-xs">{e.clientId ? clientNames[e.clientId] ?? "—" : "—"}</Td>}
            {!compact && <Td label="IP" className="font-mono text-xs text-slate-400">{e.ip ?? "—"}</Td>}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
