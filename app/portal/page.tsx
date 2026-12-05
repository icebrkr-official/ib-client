import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bell, FileText, MonitorPlay, Sparkles } from "lucide-react";
import { requireClient } from "@/lib/server/session";
import { myClient, myNotifications, visibleDocuments } from "@/lib/server/portal";
import { Card, CardHeader, EmptyState, Stat, Badge } from "@/components/ui/primitives";
import { DocIcon } from "@/components/documents";
import { docHref } from "@/lib/links";
import { ProjectSummary } from "@/components/project-status";
import { formatDate, formatDateTime } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/constants";

export const metadata: Metadata = { title: "Overview" };

export default async function PortalOverview() {
  const user = await requireClient();
  const [client, docs, notifications] = await Promise.all([myClient(user), visibleDocuments(user), myNotifications(user, 20)]);
  const unread = notifications.filter((n) => !n.readBy.includes(user.uid)).length;
  const deliverables = docs.filter((d) => d.category === "deliverable");
  const firstName = user.displayName.split(" ")[0];

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-brand-900 px-6 py-7 text-white shadow-sm sm:px-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{ backgroundImage: "radial-gradient(circle at 85% 20%, rgba(253,165,32,.28), transparent 45%)" }}
        />
        <div className="signal-bar absolute inset-x-0 bottom-0 h-1" />
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-300">{client?.name}</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Welcome back, {firstName}</h1>
          <p className="mt-2 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-brand-100">
            {client?.welcomeMessage || "This is your private workspace with icebrkr. Find your latest documents, deliverables and project updates here."}
          </p>
          {deliverables.some((d) => d.interactive) && (
            <Link
              href={docHref(deliverables.find((d) => d.interactive)!, "portal")}
              className="focus-ring mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-accent-50"
            >
              <MonitorPlay className="size-4" /> Open {deliverables.find((d) => d.interactive)!.title}
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Documents" value={docs.length} icon={<FileText className="size-5" />} />
        <Stat label="Deliverables" value={deliverables.length} icon={<Sparkles className="size-5" />} />
        <Stat label="Unread updates" value={unread} icon={<Bell className="size-5" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Recent updates"
            action={
              <Link href="/portal/notifications" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-800">
                View all <ArrowRight className="size-3" />
              </Link>
            }
          />
          {notifications.length === 0 ? (
            <EmptyState icon={<Bell className="size-5" />} title="No updates yet" description="Announcements from icebrkr will appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {notifications.slice(0, 5).map((n) => (
                <li key={n.id} className="px-5 py-3.5">
                  <div className="flex items-start gap-3">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.readBy.includes(user.uid) ? "bg-slate-200" : "bg-accent-500"}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">{n.title}</p>
                      {n.message && <p className="line-clamp-2 text-sm text-slate-500">{n.message}</p>}
                      <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Project status"
            action={
              <Link href="/portal/project" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-800">
                Details <ArrowRight className="size-3" />
              </Link>
            }
          />
          <div className="p-5">{client && <ProjectSummary project={client.project} compact />}</div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Recently shared documents"
          action={
            <Link href="/portal/documents" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-800">
              All documents <ArrowRight className="size-3" />
            </Link>
          }
        />
        {docs.length === 0 ? (
          <EmptyState icon={<FileText className="size-5" />} title="Nothing shared yet" description="Documents shared with your organisation will appear here." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {docs.slice(0, 6).map((d) => (
              <li key={d.id}>
                <Link href={docHref(d, "portal")} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                  <DocIcon mime={d.latest?.mimeType} interactive={d.interactive} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{d.title}</p>
                    <p className="text-xs text-slate-500">
                      {CATEGORY_LABELS[d.category]} · v{d.currentVersion} · {formatDate(d.latest?.uploadedAt ?? d.updatedAt)}
                    </p>
                  </div>
                  {d.interactive && <Badge tone="accent">Interactive</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
