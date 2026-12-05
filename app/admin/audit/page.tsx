import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Download, Filter } from "lucide-react";
import { requireAdmin } from "@/lib/server/session";
import { adminScope } from "@/lib/server/admin";
import { listAcceptances, listAcceptancesByClients, listAudit } from "@/lib/server/data";
import { Button, ButtonLink, Card, CardHeader, EmptyState, PageHeader, Select, Table, Td, Th, buttonClass } from "@/components/ui/primitives";
import { AuditTable } from "@/components/admin/audit-table";
import { AUDIT_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Audit Log" };

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);
  const action = one(sp.action);
  const clientId = one(sp.client);
  const before = one(sp.before);
  const tab = one(sp.tab) === "acceptances" ? "acceptances" : "events";

  const user = await requireAdmin();
  const { clients } = await adminScope(user);
  const scope = "all" as const; // every administrator can see every client
  const names = Object.fromEntries(clients.map((c) => [c.id, c.name]));

  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ action, client: clientId, tab, ...extra })) if (v) p.set(k, v);
    return `?${p.toString()}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description="Tamper-evident history of sign-ins, agreement acceptance, document activity and administrative actions."
        actions={
          <a className={buttonClass("secondary")} href={`/api/admin/audit/export${qs({ tab: undefined })}`}>
            <Download className="size-4" /> Export CSV
          </a>
        }
      />

      <div className="inline-flex rounded-lg bg-slate-200/60 p-0.5 text-sm">
        {(["events", "acceptances"] as const).map((t) => (
          <Link
            key={t}
            href={`/admin/audit?tab=${t}`}
            className={`rounded-md px-3 py-1.5 font-medium ${tab === t ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
          >
            {t === "events" ? "All events" : "NDA & Terms acceptances"}
          </Link>
        ))}
      </div>

      {tab === "events" ? (
        <Events scope={scope} action={action} clientId={clientId} before={before} names={names} qs={qs} clients={clients.map((c) => ({ id: c.id, name: c.name }))} />
      ) : (
        <Acceptances scope={scope} names={names} />
      )}
    </div>
  );
}

async function Events({
  scope,
  action,
  clientId,
  before,
  names,
  qs,
  clients,
}: {
  scope: string[] | "all";
  action?: string;
  clientId?: string;
  before?: string;
  names: Record<string, string>;
  qs: (extra: Record<string, string | undefined>) => string;
  clients: { id: string; name: string }[];
}) {
  let result: Awaited<ReturnType<typeof listAudit>>;
  let indexError: string | null = null;
  try {
    result = await listAudit({ clientIds: scope, action, clientId, before, limit: 50 });
  } catch (err) {
    // A missing composite index surfaces as FAILED_PRECONDITION with a console link.
    if ((err as { code?: number }).code === 9) {
      indexError = (err as Error).message;
      result = { entries: [], next: null };
    } else throw err;
  }

  return (
    <Card>
      <form method="get" className="flex flex-col gap-3 border-b border-slate-100 p-3 sm:flex-row sm:items-center">
        <input type="hidden" name="tab" value="events" />
        <Select name="action" defaultValue={action ?? ""} className="sm:w-64" aria-label="Action filter">
          <option value="">All actions</option>
          {Object.entries(AUDIT_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select name="client" defaultValue={clientId ?? ""} className="sm:w-56" aria-label="Client filter">
          <option value="">{scope === "all" ? "All clients & system" : "All my clients"}</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">
          <Filter className="size-4" /> Apply
        </Button>
        {(action || clientId) && (
          <Link href="/admin/audit" className="text-sm text-slate-500 hover:text-slate-800">
            Clear
          </Link>
        )}
      </form>
      {indexError && (
        <div className="m-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          This filter needs a Firestore composite index. Deploy <code>firestore.indexes.json</code> (<code>firebase deploy --only firestore:indexes</code>) and retry.
          <span className="mt-1 block break-all text-xs opacity-75">{indexError}</span>
        </div>
      )}
      {result.entries.length === 0 ? (
        <EmptyState icon={<ClipboardList className="size-6" />} title="No matching events" />
      ) : (
        <AuditTable entries={result.entries} clientNames={names} />
      )}
      <div className="flex justify-between border-t border-slate-100 px-4 py-3">
        {before ? (
          <ButtonLink href={`/admin/audit${qs({ before: undefined })}`} variant="ghost" size="sm">
            ← Newest
          </ButtonLink>
        ) : (
          <span />
        )}
        {result.next && (
          <ButtonLink href={`/admin/audit${qs({ before: result.next })}`} variant="secondary" size="sm">
            Older →
          </ButtonLink>
        )}
      </div>
    </Card>
  );
}

async function Acceptances({ scope, names }: { scope: string[] | "all"; names: Record<string, string> }) {
  const rows = scope === "all" ? await listAcceptances(300) : await listAcceptancesByClients(scope, 300);
  return (
    <Card>
      <CardHeader title="Acceptance records" description="Every NDA and Terms acceptance, with identity, versions, time and IP address." />
      {rows.length === 0 ? (
        <EmptyState title="No acceptances recorded yet" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>User</Th>
              <Th>Client</Th>
              <Th>NDA</Th>
              <Th>Terms</Th>
              <Th>Accepted</Th>
              <Th>IP</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((a) => (
              <tr key={a.id}>
                <Td label="User">
                  <span className="block font-medium text-slate-900">{a.displayName}</span>
                  <span className="text-xs text-slate-500">{a.email}</span>
                </Td>
                <Td label="Client" className="text-xs">{a.clientId ? names[a.clientId] ?? "—" : "—"}</Td>
                <Td label="NDA" className="text-xs">✓ v{a.ndaVersion}</Td>
                <Td label="Terms" className="text-xs">✓ v{a.termsVersion}</Td>
                <Td label="Accepted" className="whitespace-nowrap text-xs">{formatDateTime(a.acceptedAt)}</Td>
                <Td label="IP" className="font-mono text-xs text-slate-400">{a.ip ?? "—"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
