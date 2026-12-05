import Link from "next/link";
import type { ReactNode } from "react";
import { hasPermission, type Permission } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { LogoutButton } from "./logout-button";

interface NavItem {
  href: string;
  label: string;
  permission?: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/properties", label: "Properties", permission: "properties:read" },
  { href: "/dashboard/occupancy", label: "Rooms & Beds", permission: "beds:read" },
  { href: "/dashboard/residents", label: "Residents", permission: "residents:read" },
  { href: "/dashboard/allocations", label: "Allocations", permission: "beds:read" },
  { href: "/dashboard/imports", label: "Bulk Import", permission: "residents:write" },
  { href: "/dashboard/finance", label: "Finance", permission: "billing:read" },
  { href: "/dashboard/maintenance", label: "Maintenance", permission: "tickets:read" },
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

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="border-b border-slate-200 bg-white lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-4 py-4 lg:border-b lg:border-slate-100">
          <Link
            href="/dashboard"
            className="text-base font-bold tracking-tight text-indigo-700 focus:outline-2 focus:outline-indigo-600"
          >
            HostelOS
          </Link>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-700">
            {auth.role.replace("_", " ")}
          </span>
        </div>

        <nav aria-label="Management navigation" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:py-4">
          {visibleNav.map((item) => {
            const isActive = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-2 focus:outline-indigo-600 ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div>
            <h1 className="text-lg font-bold text-slate-900 sm:text-xl">{title}</h1>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">
              Scope: {auth.propertyScopeType === "all" ? "All Properties" : `${auth.propertyIds.length} Property`}
            </span>
            <LogoutButton />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
