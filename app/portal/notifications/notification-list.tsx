"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, FileText } from "lucide-react";
import { api } from "@/lib/client/api";
import { Badge, Button, Card, EmptyState, cx } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/format";
import type { PortalNotification } from "@/lib/types";

type Item = PortalNotification & { href: string | null };

export function NotificationList({ uid, items }: { uid: string; items: Item[] }) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [locallyRead, setLocallyRead] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const isRead = (n: Item) => n.readBy.includes(uid) || locallyRead.has(n.id);
  const unread = items.filter((n) => !isRead(n)).length;
  const shown = useMemo(() => (filter === "unread" ? items.filter((n) => !isRead(n)) : items), [filter, items, locallyRead]); // eslint-disable-line react-hooks/exhaustive-deps

  async function markRead(ids: string[] | "all") {
    setLocallyRead((s) => new Set([...s, ...(ids === "all" ? items.map((i) => i.id) : ids)]));
    try {
      await api("/api/notifications/read", { json: ids === "all" ? { all: true } : { ids } });
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-sm" role="tablist">
          {(["all", "unread"] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={cx("focus-ring rounded-md px-3 py-1 font-medium capitalize", filter === f ? "bg-white text-slate-900 shadow-sm" : "text-slate-500")}
            >
              {f} {f === "unread" && unread > 0 && `(${unread})`}
            </button>
          ))}
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={!unread}
          loading={busy}
          onClick={async () => {
            setBusy(true);
            await markRead("all");
            setBusy(false);
          }}
        >
          <CheckCheck className="size-3.5" /> Mark all as read
        </Button>
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={<Bell className="size-6" />} title={filter === "unread" ? "You're all caught up" : "No notifications yet"} />
      ) : (
        <ul className="divide-y divide-slate-100">
          {shown.map((n) => {
            const read = isRead(n);
            return (
              <li key={n.id} className={cx("flex gap-4 px-4 py-4 sm:px-5", !read && "bg-accent-50/40")}>
                <span className={cx("mt-1.5 size-2.5 shrink-0 rounded-full", read ? "bg-slate-200" : "bg-accent-500")} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={cx("text-sm", read ? "text-slate-700" : "font-semibold text-slate-900")}>{n.title}</p>
                    {!read ? <Badge tone="accent">Unread</Badge> : <Badge>Read</Badge>}
                  </div>
                  {n.message && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{n.message}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span>{formatDateTime(n.createdAt)}</span>
                    {n.href && (
                      <Link
                        href={n.href}
                        onClick={() => !read && markRead([n.id])}
                        className="inline-flex items-center gap-1 font-medium text-brand-600 hover:text-brand-800"
                      >
                        <FileText className="size-3.5" /> {n.documentTitle ?? "Open document"}
                      </Link>
                    )}
                    {n.documentId && !n.href && <span>Document no longer available</span>}
                    {!read && (
                      <button onClick={() => markRead([n.id])} className="font-medium text-slate-500 hover:text-slate-800">
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
