import { and, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Panel, StatCard } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import { VisualOccupancyBoard } from "@/features/occupancy/components/occupancy-board";
import { OccupancyFilterBar } from "@/features/occupancy/components/occupancy-controls";
import { getDb } from "@/infrastructure/database/connection";
import {
  bedAllocations,
  beds,
  floors,
  residents,
  rooms,
  stays,
} from "@/infrastructure/database/schema";
import { bedService } from "@/modules/beds";
import type { BedStatus } from "@/modules/beds/validators/bed.validator";
import { propertyService } from "@/modules/properties";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";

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

  // Enrich with floor/room & active resident name for the Visual Occupancy Board
  const db = getDb();
  const boardBeds = selectedPropertyId
    ? await db
        .select({
          id: beds.id,
          bedCode: beds.bedCode,
          status: beds.status,
          isSellable: beds.isSellable,
          monthlyRate: beds.monthlyRate,
          roomNumber: rooms.roomNumber,
          floorName: floors.name,
        })
        .from(beds)
        .innerJoin(rooms, eq(beds.roomId, rooms.id))
        .innerJoin(floors, eq(rooms.floorId, floors.id))
        .where(
          and(
            eq(beds.organizationId, auth.organizationId),
            eq(beds.propertyId, selectedPropertyId),
            ...(selectedStatus ? [eq(beds.status, selectedStatus)] : []),
          ),
        )
    : [];

  const activeResidentMap = new Map<string, { fullName: string; phone: string }>();
  if (selectedPropertyId) {
    const activeAllocs = await db
      .select({
        bedId: bedAllocations.bedId,
        fullName: residents.fullName,
        phone: residents.phone,
      })
      .from(bedAllocations)
      .innerJoin(stays, eq(bedAllocations.stayId, stays.id))
      .innerJoin(residents, eq(stays.residentId, residents.id))
      .where(
        and(
          eq(bedAllocations.organizationId, auth.organizationId),
          eq(bedAllocations.propertyId, selectedPropertyId),
          inArray(bedAllocations.status, ["active"]),
        ),
      );
    for (const a of activeAllocs) {
      activeResidentMap.set(a.bedId, { fullName: a.fullName, phone: a.phone });
    }
  }

  const enrichedTiles = boardBeds.map((b) => ({
    ...b,
    residentName: activeResidentMap.get(b.id)?.fullName ?? null,
    residentPhone: activeResidentMap.get(b.id)?.phone ?? null,
  }));

  const canWriteBeds = hasPermission(auth.role, "beds:write");

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/occupancy"
      title="Room & Bed Occupancy Board"
      subtitle="Floor & room grid showing physical vs. sellable capacity with icon, text, and color."
    >
      {propsResult.items.length === 0 ? (
        <Panel title="No Properties Found">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Create a property first to manage rooms and beds.
          </p>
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
            title="Visual Floor & Room Grid"
            description="Click any bed tile to inspect resident details or trigger quick actions."
            actions={
              <OccupancyFilterBar
                properties={propsResult.items.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
                selectedPropertyId={selectedPropertyId}
                selectedStatus={resolvedParams.status ?? ""}
              />
            }
          >
            {enrichedTiles.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No beds match the selected filters.
              </p>
            ) : (
              <VisualOccupancyBoard beds={enrichedTiles} canWriteBeds={canWriteBeds} />
            )}
          </Panel>
        </>
      )}
    </DashboardShell>
  );
}
