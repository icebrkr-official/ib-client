import type { Metadata } from "next";
import { Building2, FolderKanban, Mail, Megaphone, UserRound } from "lucide-react";
import { requireClient } from "@/lib/server/session";
import { myClient, myNotifications, visibleDocuments } from "@/lib/server/portal";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/primitives";
import { DocumentRow } from "@/components/documents";
import { ProjectSummary } from "@/components/project-status";
import { formatDateTime } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/constants";
import type { DocumentCategory } from "@/lib/types";

export const metadata: Metadata = { title: "Project" };

const SECTIONS: { category: DocumentCategory; blurb: string }[] = [
  { category: "proposal", blurb: "Commercial and technical proposals for your engagement." },
  { category: "planning", blurb: "Plans, roadmaps and schedules." },
  { category: "deliverable", blurb: "Completed outputs and project dashboards." },
  { category: "report", blurb: "Status and progress reports." },
  { category: "meeting_notes", blurb: "Minutes and decisions from project meetings." },
  { category: "contract", blurb: "Agreements and statements of work." },
];

export default async function ProjectPage() {
  const user = await requireClient();
  const [client, docs, updates] = await Promise.all([myClient(user), visibleDocuments(user), myNotifications(user, 10)]);
  if (!client) return null;

  return (
    <div className="space-y-6">
      <PageHeader title="Project information" description={`Everything about the ${client.name} engagement in one place.`} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={<span className="inline-flex items-center gap-2"><FolderKanban className="size-4 text-slate-400" /> Project details</span>} />
          <div className="p-5">
            <ProjectSummary project={client.project} />
          </div>
        </Card>
        <Card>
          <CardHeader title={<span className="inline-flex items-center gap-2"><Building2 className="size-4 text-slate-400" /> Organisation</span>} />
          <dl className="space-y-3 p-5 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Client</dt>
              <dd className="font-medium text-slate-900">{client.name}</dd>
            </div>
            {client.industry && (
              <div>
                <dt className="text-xs text-slate-500">Sector</dt>
                <dd className="text-slate-700">{client.industry}</dd>
              </div>
            )}
            {client.contactName && (
              <div>
                <dt className="text-xs text-slate-500">Primary contact</dt>
                <dd className="flex items-center gap-1.5 text-slate-700">
                  <UserRound className="size-3.5 text-slate-400" /> {client.contactName}
                </dd>
                {client.contactEmail && (
                  <dd className="flex items-center gap-1.5 text-slate-500">
                    <Mail className="size-3.5 text-slate-400" /> {client.contactEmail}
                  </dd>
                )}
              </div>
            )}
          </dl>
        </Card>
      </div>

      {SECTIONS.map(({ category, blurb }) => {
        const items = docs.filter((d) => d.category === category);
        if (!items.length && category !== "proposal" && category !== "planning" && category !== "deliverable") return null;
        return (
          <Card key={category}>
            <CardHeader title={CATEGORY_LABELS[category]} description={blurb} />
            {items.length ? (
              <div className="divide-y divide-slate-100">
                {items.map((d) => (
                  <DocumentRow key={d.id} doc={d} />
                ))}
              </div>
            ) : (
              <p className="px-5 py-6 text-sm text-slate-500">Nothing shared in this section yet.</p>
            )}
          </Card>
        );
      })}

      <Card>
        <CardHeader title={<span className="inline-flex items-center gap-2"><Megaphone className="size-4 text-slate-400" /> Project updates</span>} />
        {updates.length === 0 ? (
          <EmptyState title="No updates yet" />
        ) : (
          <ol className="relative space-y-5 p-5 before:absolute before:bottom-5 before:left-[27px] before:top-5 before:w-px before:bg-slate-200">
            {updates.map((u) => (
              <li key={u.id} className="relative flex gap-4">
                <span className="z-10 mt-1 size-3.5 shrink-0 rounded-full border-2 border-white bg-accent-500 ring-2 ring-accent-100" />
                <div>
                  <p className="text-sm font-medium text-slate-900">{u.title}</p>
                  {u.message && <p className="mt-0.5 whitespace-pre-line text-sm text-slate-600">{u.message}</p>}
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(u.createdAt)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
