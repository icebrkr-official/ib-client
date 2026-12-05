import type { Metadata } from "next";
import { requireClient } from "@/lib/server/session";
import { myNotifications, visibleDocuments } from "@/lib/server/portal";
import { PageHeader } from "@/components/ui/primitives";
import { NotificationList } from "./notification-list";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireClient();
  const [items, docs] = await Promise.all([myNotifications(user, 200), visibleDocuments(user)]);
  // Only link to documents the user can still open.
  const docLinks = Object.fromEntries(docs.map((d) => [d.id, d.interactive ? `/portal/deliverables/${d.id}` : `/portal/documents/${d.id}`]));
  return (
    <>
      <PageHeader title="Notifications" description="Announcements and document updates from icebrkr." />
      <NotificationList
        uid={user.uid}
        items={items.map((n) => ({ ...n, recipientIds: [], href: n.documentId ? docLinks[n.documentId] ?? null : null }))}
      />
    </>
  );
}
