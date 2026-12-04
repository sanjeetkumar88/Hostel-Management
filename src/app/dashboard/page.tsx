import Link from "next/link";
import { redirect } from "next/navigation";
import { Panel, StatCard } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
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

  const [org, propsResult] = await Promise.all([
    organizationService.getCurrent(auth),
    propertyService.listProperties(auth, { page: 1, limit: 20, includeArchived: false }),
  ]);

  const primaryProperty = propsResult.items[0];
  const bedData = primaryProperty
    ? await bedService.listBeds(auth, primaryProperty.id, { page: 1, limit: 10 })
    : null;

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard"
      title={`${org.name} — Command Center`}
      subtitle={`Mode: ${org.mode.replace("_", " ")} · Timezone: ${org.timezone}`}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Properties"
          value={propsResult.total}
          subtitle="Within your authorized scope"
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
        description="Select a property to inspect rooms, beds, and staff assignments."
        actions={
          <Link
            href="/dashboard/properties"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Manage Properties
          </Link>
        }
      >
        {propsResult.items.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-slate-600">No properties configured yet.</p>
            <Link
              href="/dashboard/properties"
              className="mt-3 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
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
                className="rounded-lg border border-slate-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/30"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">{prop.name}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-700">
                    {prop.code}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-xs text-slate-500">{prop.address}</p>
                <p className="mt-3 text-xs font-medium text-indigo-600">Open Occupancy Board →</p>
              </Link>
            ))}
          </div>
        )}
      </Panel>
    </DashboardShell>
  );
}
