import type { Metadata } from "next";
import Link from "next/link";
import { MonitorPlay, Presentation } from "lucide-react";
import { requireClient } from "@/lib/server/session";
import { visibleDocuments } from "@/lib/server/portal";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { DocIcon, DocumentRow } from "@/components/documents";
import { docHref } from "@/lib/links";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Client Deliverables" };

export default async function DeliverablesPage() {
  const user = await requireClient();
  const deliverables = (await visibleDocuments(user)).filter((d) => d.category === "deliverable");
  const interactive = deliverables.filter((d) => d.interactive);
  const files = deliverables.filter((d) => !d.interactive);

  return (
    <div className="space-y-6">
      <PageHeader title="Client Deliverables" description={`Project dashboards and deliverables prepared by icebrkr for ${user.clientName}.`} />

      {deliverables.length === 0 && (
        <Card>
          <EmptyState icon={<Presentation className="size-6" />} title="No deliverables yet" description="Deliverables will appear here as the project progresses." />
        </Card>
      )}

      {interactive.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Interactive dashboards</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {interactive.map((d) => (
              <Link key={d.id} href={docHref(d, "portal")} className="group focus-ring rounded-xl">
                <Card className="h-full overflow-hidden transition-shadow group-hover:shadow-md">
                  <div className="relative flex h-28 items-center justify-center bg-gradient-to-br from-brand-950 to-brand-800">
                    <div className="signal-bar absolute inset-x-0 bottom-0 h-1" />
                    <MonitorPlay className="size-10 text-accent-400 transition-transform group-hover:scale-110" />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2">
                      <DocIcon interactive />
                      <h3 className="font-semibold text-slate-900 group-hover:text-brand-700">{d.title}</h3>
                    </div>
                    {d.description && <p className="mt-2 line-clamp-3 text-sm text-slate-500">{d.description}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <Badge tone="accent">Interactive</Badge>
                      <span>v{d.currentVersion}</span>·<span>Updated {formatDate(d.latest?.uploadedAt ?? d.updatedAt)}</span>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {files.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Deliverable files</h2>
          <Card className="divide-y divide-slate-100">
            {files.map((d) => (
              <DocumentRow key={d.id} doc={d} />
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}
