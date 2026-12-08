import Link from "next/link";
import type { ReactNode } from "react";
import { hasPermission, type Permission } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { DashboardMobileBottomNav, DashboardSidebarNav, type NavLinkItem } from "./dashboard-nav";
import { LogoutButton } from "./logout-button";
import { GlobalCommandBar } from "./shell-controls";

interface NavItem extends NavLinkItem {
  permission?: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Overview", shortLabel: "Home" },
  { href: "/dashboard/properties", label: "Properties", permission: "properties:read" },
  { href: "/dashboard/occupancy", label: "Rooms & Beds", shortLabel: "Beds", permission: "beds:read" },
  { href: "/dashboard/residents", label: "Residents", shortLabel: "Residents", permission: "residents:read" },
  { href: "/dashboard/allocations", label: "Allocations", permission: "beds:read" },
  { href: "/dashboard/imports", label: "Bulk Import", permission: "residents:write" },
  { href: "/dashboard/finance", label: "Finance", shortLabel: "Finance", permission: "billing:read" },
  { href: "/dashboard/maintenance", label: "Maintenance", shortLabel: "Tickets", permission: "tickets:read" },
  { href: "/dashboard/announcements", label: "Announcements", permission: "notifications:read" },
  { href: "/dashboard/staff", label: "Staff & Access", permission: "staff:read" },
  { href: "/dashboard/settings", label: "Settings", permission: "org:read" },
];

export function DashboardLayoutShell({
  auth,
  children,
}: {
  auth: AuthContext;
  children: ReactNode;
}) {
  const visibleNav: NavLinkItem[] = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(auth.role, item.permission),
  ).map(({ href, label, shortLabel }) => ({ href, label, shortLabel }));

  const mobileBottomNav = visibleNav.filter((i) => i.shortLabel).slice(0, 5);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      <aside className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-4 py-4 lg:border-b lg:border-slate-100 dark:lg:border-slate-800">
          <Link
            href="/dashboard"
            className="text-base font-bold tracking-tight text-indigo-700 focus:outline-2 focus:outline-indigo-600 dark:text-indigo-400"
          >
            HostelOS
          </Link>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {auth.role.replace("_", " ")}
          </span>
        </div>

        <DashboardSidebarNav items={visibleNav} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-end gap-2 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:gap-3 sm:px-6">
          <GlobalCommandBar />
          <LogoutButton />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 pb-24 sm:p-6 lg:pb-8">
          {children}
        </main>
      </div>

      <DashboardMobileBottomNav items={mobileBottomNav} />
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
      <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-xl">{title}</h1>
      {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
    </div>
  );
}
