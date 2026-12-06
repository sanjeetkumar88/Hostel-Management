import Link from "next/link";
import type { ReactNode } from "react";
import { hasPermission, type Permission } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { LogoutButton } from "./logout-button";
import { GlobalCommandBar } from "./shell-controls";

interface NavItem {
  href: string;
  label: string;
  shortLabel?: string;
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

export function DashboardShell({
  auth,
  activePath,
  title,
  subtitle,
  children,
}: {
  auth: AuthContext;
  activePath: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(auth.role, item.permission),
  );
  const mobileBottomNav = visibleNav.filter((i) => i.shortLabel).slice(0, 5);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      <aside className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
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

        <nav aria-label="Management navigation" className="hidden gap-1 px-3 py-4 lg:flex lg:flex-col">
          {visibleNav.map((item) => {
            const isActive = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-2 focus:outline-indigo-600 ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-xl">{title}</h1>
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <GlobalCommandBar />
            <LogoutButton />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 pb-24 sm:p-6 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (E.8: 44px touch targets, 375px safe) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
      >
        {mobileBottomNav.map((item) => {
          const isActive = activePath === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[48px] flex-col items-center justify-center px-1 py-2 text-[11px] font-semibold ${
                isActive
                  ? "text-indigo-600 dark:text-indigo-400"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {item.shortLabel ?? item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
