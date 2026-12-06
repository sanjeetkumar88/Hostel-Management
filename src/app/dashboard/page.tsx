import { and, eq, inArray, sql } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Panel, StatCard } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import { getDb } from "@/infrastructure/database/connection";
import {
  invoices,
  maintenanceTickets,
  payments,
  stays,
} from "@/infrastructure/database/schema";
import { bedService } from "@/modules/beds";
import { organizationService } from "@/modules/organizations";
import { propertyService } from "@/modules/properties";
import { requireAuth } from "@/shared/auth/session-context";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  let auth;
  try {
    auth = await requireAuth();
  } catch {
    redirect("/login");
  }

  const db = getDb();
  const scopeFilter =
    auth.propertyScopeType === "selected" && auth.propertyIds.length > 0
      ? auth.propertyIds
      : null;

  const [org, propsResult, overdueRows, arrivalRows, departureRows, ticketRows, pendingPayRows] =
    await Promise.all([
      organizationService.getCurrent(auth),
      propertyService.listProperties(auth, { page: 1, limit: 20, includeArchived: false }),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(invoices)
        .where(
          and(
            eq(invoices.organizationId, auth.organizationId),
            inArray(invoices.status, ["overdue", "issued", "partially_paid"]),
            ...(scopeFilter ? [inArray(invoices.propertyId, scopeFilter)] : []),
          ),
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(stays)
        .where(
          and(
            eq(stays.organizationId, auth.organizationId),
            eq(stays.status, "reserved"),
            ...(scopeFilter ? [inArray(stays.propertyId, scopeFilter)] : []),
          ),
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(stays)
        .where(
          and(
            eq(stays.organizationId, auth.organizationId),
            eq(stays.status, "notice_given"),
            ...(scopeFilter ? [inArray(stays.propertyId, scopeFilter)] : []),
          ),
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(maintenanceTickets)
        .where(
          and(
            eq(maintenanceTickets.organizationId, auth.organizationId),
            inArray(maintenanceTickets.status, ["open", "in_progress"]),
            ...(scopeFilter ? [inArray(maintenanceTickets.propertyId, scopeFilter)] : []),
          ),
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(payments)
        .where(
          and(
            eq(payments.organizationId, auth.organizationId),
            inArray(payments.status, ["pending", "pending_approval"]),
            ...(scopeFilter ? [inArray(payments.propertyId, scopeFilter)] : []),
          ),
        ),
    ]);

  const primaryProperty = propsResult.items[0];
  const bedData = primaryProperty
    ? await bedService.listBeds(auth, primaryProperty.id, { page: 1, limit: 10 })
    : null;

  const refreshedAt = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const scopeLabel =
    auth.propertyScopeType === "all"
      ? "All Properties"
      : `${auth.propertyIds.length} Assigned Property(s)`;

  const actionItems = [
    {
      label: "Open / Overdue Dues",
      count: overdueRows[0]?.count ?? 0,
      href: "/dashboard/finance",
      hint: "Review unpaid invoices & collect",
      tone: "border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200",
    },
    {
      label: "Arrivals & Departures",
      count: (arrivalRows[0]?.count ?? 0) + (departureRows[0]?.count ?? 0),
      href: "/dashboard/allocations",
      hint: `${arrivalRows[0]?.count ?? 0} reserved · ${departureRows[0]?.count ?? 0} notice given`,
      tone: "border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200",
    },
    {
      label: "Open Maintenance",
      count: ticketRows[0]?.count ?? 0,
      href: "/dashboard/maintenance",
      hint: "Triage & resolve complaints",
      tone: "border-indigo-200 bg-indigo-50/70 text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200",
    },
    {
      label: "Unmatched / Pending Pay",
      count: pendingPayRows[0]?.count ?? 0,
      href: "/dashboard/finance",
      hint: "Sync Razorpay or approve offline",
      tone: "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200",
    },
  ];

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard"
      title={`${org.name} — Command Center`}
      subtitle={`Scope: ${scopeLabel} · Refreshed ${refreshedAt} IST`}
    >
      {/* Needs Action Today */}
      <Panel
        title="Needs Action Today"
        description="Click any action counter to drill directly into the filtered operational queue."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {actionItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`block min-h-[88px] rounded-xl border p-4 transition hover:shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${item.tone}`}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide">{item.label}</span>
                <span className="text-2xl font-extrabold">{item.count}</span>
              </div>
              <p className="mt-2 text-xs opacity-80">{item.hint} →</p>
            </Link>
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Properties"
          value={propsResult.total}
          subtitle={scopeLabel}
          accent="indigo"
        />
        <StatCard
          title="Vacant Sellable Beds"
          value={bedData?.summary.vacantSellable ?? 0}
          subtitle={`Out of ${bedData?.summary.sellableBeds ?? 0} sellable beds`}
          accent="emerald"
        />
        <StatCard
          title="Occupied Beds"
          value={bedData?.summary.occupied ?? 0}
          subtitle={`${bedData?.summary.reserved ?? 0} reserved holds`}
          accent="amber"
        />
        <StatCard
          title="Blocked / Maintenance"
          value={(bedData?.summary.maintenance ?? 0) + (bedData?.summary.cleaning ?? 0)}
          subtitle={`${bedData?.summary.cleaning ?? 0} cleaning · ${bedData?.summary.maintenance ?? 0} maintenance`}
          accent="rose"
        />
      </div>

      <Panel
        title="Properties Overview"
        description="Select a property to open its visual Floor & Room Occupancy Board."
        actions={
          <Link
            href="/dashboard/properties"
            className="inline-flex min-h-[38px] items-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Manage Properties
          </Link>
        }
      >
        {propsResult.items.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">No properties configured yet.</p>
            <Link
              href="/dashboard/properties"
              className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Add your first property
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {propsResult.items.map((prop) => (
              <Link
                key={prop.id}
                href={`/dashboard/occupancy?propertyId=${prop.id}`}
                className="rounded-lg border border-slate-200 bg-white p-4 transition hover:border-indigo-300 hover:bg-indigo-50/30 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{prop.name}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {prop.code}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">{prop.address}</p>
                <p className="mt-3 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  Open Occupancy Board →
                </p>
              </Link>
            ))}
          </div>
        )}
      </Panel>
    </DashboardShell>
  );
}
