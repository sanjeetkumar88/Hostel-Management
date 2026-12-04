import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel, StatCard } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import {
  BedStatusSelect,
  OccupancyFilterBar,
} from "@/features/occupancy/components/occupancy-controls";
import { bedService } from "@/modules/beds";
import type { BedStatus } from "@/modules/beds/validators/bed.validator";
import { propertyService } from "@/modules/properties";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";
import { formatINR } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function OccupancyPage({
  searchParams,
}: {
  searchParams: Promise<{ propertyId?: string; status?: string }>;
}) {
  let auth;
  try {
    auth = await requireAuth("beds:read");
  } catch {
    redirect("/login");
  }

  const resolvedParams = await searchParams;
  const propsResult = await propertyService.listProperties(auth, {
    page: 1,
    limit: 50,
    includeArchived: false,
  });

  const selectedPropertyId = resolvedParams.propertyId ?? propsResult.items[0]?.id ?? "";
  const selectedStatus = (resolvedParams.status as BedStatus | undefined) ?? undefined;

  const bedResult = selectedPropertyId
    ? await bedService.listBeds(auth, selectedPropertyId, {
        page: 1,
        limit: 100,
        status: selectedStatus,
      })
    : null;

  const canWriteBeds = hasPermission(auth.role, "beds:write");

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/occupancy"
      title="Room & Bed Occupancy Board"
      subtitle="Physical capacity vs. sellable bed availability with clear state labels."
    >
      {propsResult.items.length === 0 ? (
        <Panel title="No Properties Found">
          <p className="text-sm text-slate-600">Create a property first to manage rooms and beds.</p>
        </Panel>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Physical Capacity"
              value={bedResult?.summary.totalPhysicalCapacity ?? 0}
              subtitle={`${bedResult?.summary.totalBeds ?? 0} configured beds`}
            />
            <StatCard
              title="Vacant Sellable"
              value={bedResult?.summary.vacantSellable ?? 0}
              accent="emerald"
            />
            <StatCard
              title="Occupied / Reserved"
              value={(bedResult?.summary.occupied ?? 0) + (bedResult?.summary.reserved ?? 0)}
              subtitle={`${bedResult?.summary.occupied ?? 0} occupied · ${bedResult?.summary.reserved ?? 0} reserved`}
              accent="indigo"
            />
            <StatCard
              title="Cleaning / Maintenance"
              value={(bedResult?.summary.cleaning ?? 0) + (bedResult?.summary.maintenance ?? 0)}
              accent="rose"
            />
          </div>

          <Panel
            title="Bed Inventory"
            description="Status is always paired with text labels for accessibility."
            actions={
              <OccupancyFilterBar
                properties={propsResult.items.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
                selectedPropertyId={selectedPropertyId}
                selectedStatus={resolvedParams.status ?? ""}
              />
            }
          >
            {!bedResult || bedResult.items.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No beds match the selected filters.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {bedResult.items.map((bed) => (
                  <div
                    key={bed.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {bed.bedCode}
                        </span>
                        <StatusBadge variant={bed.status as BedStatus} />
                      </div>
                      <p className="mt-2 text-sm font-semibold text-slate-700">
                        {formatINR(bed.monthlyRate)}
                        <span className="text-xs font-normal text-slate-500">/mo</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {bed.isSellable ? "Sellable" : "Not sellable"}
                      </p>
                    </div>
                    {canWriteBeds && (
                      <BedStatusSelect bedId={bed.id} currentStatus={bed.status} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </>
      )}
    </DashboardShell>
  );
}
