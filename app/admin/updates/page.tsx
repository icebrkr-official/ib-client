import type { Metadata } from "next";
import { Megaphone } from "lucide-react";
import { requireAdmin } from "@/lib/server/session";
import { adminScope, scopedDocuments, scopedUsers } from "@/lib/server/admin";
import { listNotificationsForClients } from "@/lib/server/data";
import { emailConfigured } from "@/lib/server/email";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { SendUpdateForm } from "@/components/admin/send-update-form";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Send Update" };

export default async function UpdatesPage({ searchParams }: PageProps<"/admin/updates">) {
  const sp = await searchParams;
  const user = await requireAdmin();
  const { clients } = await adminScope(user);
  const [users, docs, history] = await Promise.all([
    scopedUsers(user),
    scopedDocuments(clients),
    listNotificationsForClients("all", 50),
  ]);
  const activeClientUsers = users.filter((u) => u.role === "client" && u.status === "active");
  const names = Object.fromEntries(clients.map((c) => [c.id, c.name]));

  const clientOpts = clients.map((c) => ({
    id: c.id,
    name: c.name,
    active: c.status === "active",
    recipients: activeClientUsers.filter((u) => u.clientId === c.id).length,
  }));
  const docOpts = docs
    .filter((d) => d.status === "active" && d.latest)
    .map((d) => ({
      id: d.id,
      title: d.title,
      clientId: d.clientId,
      restricted: d.access.mode === "restricted" ? activeClientUsers.filter((u) => d.access.userIds.includes(u.uid)).length : null,
    }));
  const pick = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

  return (
    <div className="space-y-6">
      <PageHeader title="Send Update" description="Notify every authorised user of a client organisation by email and in their portal. Updates never reach other organisations." />
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <SendUpdateForm
            clients={clientOpts}
            documents={docOpts}
            defaultClientId={pick(sp.client)}
            defaultDocumentId={pick(sp.document)}
            emailConfigured={emailConfigured()}
          />
        </div>
        <Card className="xl:col-span-3">
          <CardHeader title="Update history" description="Most recent 50 updates across all clients." />
          {history.length === 0 ? (
            <EmptyState icon={<Megaphone className="size-6" />} title="No updates sent yet" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Update</Th>
                  <Th>Client</Th>
                  <Th>Delivery</Th>
                  <Th>Sent</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((n) => (
                  <tr key={n.id}>
                    <Td label="Update">
                      <span className="block font-medium text-slate-900">{n.title}</span>
                      {n.documentTitle && <span className="text-xs text-slate-500">📄 {n.documentTitle}</span>}
                    </Td>
                    <Td label="Client" className="text-xs">{names[n.clientId] ?? "—"}</Td>
                    <Td label="Delivery" className="text-xs">
                      <span className="block">{n.recipientIds.length} recipient(s) · {n.readBy.length} read</span>
                      {n.emailSent > 0 && <Badge tone="green">{n.emailSent} emailed</Badge>} {n.emailFailed > 0 && <Badge tone="red">{n.emailFailed} failed</Badge>}
                    </Td>
                    <Td label="Sent" className="whitespace-nowrap text-xs">
                      {formatDateTime(n.createdAt)}
                      <span className="block text-slate-400">{n.createdByEmail}</span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
