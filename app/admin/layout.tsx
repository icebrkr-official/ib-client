import { resolveSession } from "@/lib/server/session";
import { AppShell, type ShellData } from "@/components/app-shell";

/**
 * Non-blocking layout (see app/portal/layout.tsx). Every admin page calls
 * requireAdmin()/requireSuperAdmin() and every admin API authorizes itself.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AppShell variant="admin" data={shellData()}>
      {children}
    </AppShell>
  );
}

async function shellData(): Promise<ShellData> {
  const s = await resolveSession();
  if (!s.ok || s.user.role === "client") return null;
  return { user: s.user, unread: 0 };
}
