import { resolveSession } from "@/lib/server/session";
import { unreadCount } from "@/lib/server/portal";
import { AppShell, type ShellData } from "@/components/app-shell";

/**
 * The layout never blocks on the session: the shell receives an un-awaited
 * promise and reads it inside its own Suspense boundaries, so each page's
 * loading state shows instantly. Authorization is enforced by every page
 * (requireClient) and every API route — never by the layout alone.
 */
export default function PortalLayout({ children }: LayoutProps<"/portal">) {
  return (
    <AppShell variant="client" data={shellData()}>
      {children}
    </AppShell>
  );
}

async function shellData(): Promise<ShellData> {
  const s = await resolveSession();
  if (!s.ok || s.user.role !== "client") return null;
  return { user: s.user, unread: await unreadCount(s.user) };
}
