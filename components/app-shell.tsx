"use client";

import { Suspense, use, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  ClipboardList,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Presentation,
  ScrollText,
  Send,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Logo } from "./logo";
import { cx } from "./ui/primitives";
import { ROLE_LABELS } from "@/lib/constants";
import { initials } from "@/lib/format";
import type { SessionUser } from "@/lib/types";

/** Session-derived data for the chrome. Resolved lazily so pages never wait on it. */
export type ShellData = { user: SessionUser; unread: number } | null;

interface NavItem {
  href: string;
  label: string;
  icon: typeof Bell;
  exact?: boolean;
  badge?: "unread";
  superOnly?: boolean;
}

const CLIENT_NAV: NavItem[] = [
  { href: "/portal", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/portal/deliverables", label: "Client Deliverables", icon: Presentation },
  { href: "/portal/documents", label: "Documents", icon: FileText },
  { href: "/portal/project", label: "Project", icon: FolderKanban },
  { href: "/portal/notifications", label: "Notifications", icon: Bell, badge: "unread" },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/clients", label: "Clients", icon: Building2 },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/documents", label: "Documents", icon: FileText },
  { href: "/admin/updates", label: "Send Update", icon: Send },
  { href: "/admin/audit", label: "Audit Log", icon: ClipboardList },
  { href: "/admin/legal", label: "Legal Documents", icon: ScrollText, superOnly: true },
];

function UnreadBadge({ data }: { data: Promise<ShellData> }) {
  const unread = use(data)?.unread ?? 0;
  if (!unread) return null;
  return <span className="rounded-full bg-accent-400 px-1.5 py-0.5 text-[10px] font-bold text-brand-950">{unread > 99 ? "99+" : unread}</span>;
}

function NavLink({ item, pathname, onNavigate, children }: { item: NavItem; pathname: string | null; onNavigate: () => void; children?: ReactNode }) {
  const active = pathname !== null && (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/"));
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cx(
        "focus-ring group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        active ? "bg-white/10 text-white" : "text-brand-200 hover:bg-white/5 hover:text-white",
      )}
      aria-current={active ? "page" : undefined}
    >
      <Icon className={cx("size-[18px]", active ? "text-accent-300" : "text-brand-300 group-hover:text-accent-200")} />
      <span className="flex-1">{item.label}</span>
      {children}
    </Link>
  );
}

function SuperOnly({ data, children }: { data: Promise<ShellData>; children: ReactNode }) {
  return use(data)?.user.role === "super_admin" ? children : null;
}

function WorkspaceBadge({ variant, data }: { variant: "admin" | "client"; data: Promise<ShellData> }) {
  const user = use(data)?.user;
  if (!user) return null;
  if (variant === "client") {
    return user.clientName ? (
      <div className="mx-4 mb-3 rounded-lg bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-300">Workspace</p>
        <p className="truncate text-sm font-medium text-white">{user.clientName}</p>
      </div>
    ) : null;
  }
  return (
    <div className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-brand-200 ring-1 ring-white/10">
      <ShieldCheck className="size-4 text-accent-300" /> {ROLE_LABELS[user.role]} console
    </div>
  );
}

function UserCard({ data }: { data: Promise<ShellData> }) {
  const user = use(data)?.user;
  if (!user) return <div className="h-9 flex-1" />;
  return (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-400/20 text-xs font-semibold text-accent-200 ring-1 ring-accent-300/30">
        {initials(user.displayName)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{user.displayName}</p>
        <p className="truncate text-xs text-brand-300">{user.email}</p>
      </div>
    </>
  );
}

function NavList({ nav, data, pathname, onNavigate }: { nav: NavItem[]; data: Promise<ShellData>; pathname: string | null; onNavigate: () => void }) {
  return nav.map((item) => {
    const link = (
      <NavLink key={item.href} item={item} pathname={pathname} onNavigate={onNavigate}>
        {item.badge && (
          <Suspense>
            <UnreadBadge data={data} />
          </Suspense>
        )}
      </NavLink>
    );
    return item.superOnly ? (
      <Suspense key={item.href}>
        <SuperOnly data={data}>{link}</SuperOnly>
      </Suspense>
    ) : (
      link
    );
  });
}

/** Reads the URL (runtime data), so it renders inside a Suspense boundary. */
function ActiveNavList(props: { nav: NavItem[]; data: Promise<ShellData>; onNavigate: () => void }) {
  return <NavList {...props} pathname={usePathname()} />;
}

export function AppShell({ variant, data, children }: { variant: "admin" | "client"; data: Promise<ShellData>; children: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false); // mobile drawer; nav links close it
  const close = () => setOpen(false);
  const [signingOut, setSigningOut] = useState(false);
  const nav = variant === "client" ? CLIENT_NAV : ADMIN_NAV;

  async function signOut() {
    setSigningOut(true);
    await fetch("/api/auth/session", { method: "DELETE" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-brand-950 text-brand-100">
      <div className="signal-bar h-1" />
      <div className="flex h-16 items-center justify-between px-5">
        <Link href={variant === "admin" ? "/admin" : "/portal"} onClick={close} className="focus-ring rounded-md">
          <Logo inverted />
        </Link>
        <button className="rounded-md p-1 text-brand-200 hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="size-5" />
        </button>
      </div>

      <Suspense fallback={<div className="mx-4 mb-3 h-[52px] animate-pulse rounded-lg bg-white/5" />}>
        <WorkspaceBadge variant={variant} data={data} />
      </Suspense>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2" aria-label="Main">
        <Suspense fallback={<NavList nav={nav} data={data} pathname={null} onNavigate={close} />}>
          <ActiveNavList nav={nav} data={data} onNavigate={close} />
        </Suspense>
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <Suspense fallback={<div className="h-9 flex-1 animate-pulse rounded bg-white/5" />}>
            <UserCard data={data} />
          </Suspense>
          <button
            onClick={signOut}
            disabled={signingOut}
            className="focus-ring rounded-md p-1.5 text-brand-300 hover:bg-white/10 hover:text-white disabled:opacity-50"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      <div className={cx("fixed inset-0 z-40 lg:hidden", open ? "" : "pointer-events-none")} aria-hidden={!open}>
        <div className={cx("absolute inset-0 bg-brand-950/50 transition-opacity", open ? "opacity-100" : "opacity-0")} onClick={() => setOpen(false)} />
        <aside className={cx("absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-xl transition-transform", open ? "translate-x-0" : "-translate-x-full")}>
          {sidebar}
        </aside>
      </div>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
          <button className="focus-ring rounded-md p-1.5 text-slate-600 hover:bg-slate-100" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <Logo />
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
