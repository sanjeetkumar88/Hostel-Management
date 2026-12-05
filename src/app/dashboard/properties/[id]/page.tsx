import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import {
  AddBedForm,
  AddBlockOrFloorForm,
  AddBuildingForm,
  AddRoomForm,
  AddRoomTypeForm,
} from "@/features/properties/components/property-hierarchy-forms";
import { propertyService } from "@/modules/properties";
import { roomService } from "@/modules/rooms";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";
import { formatINR } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  let auth;
  try {
    auth = await requireAuth("properties:read");
  } catch {
    redirect("/login");
  }

  const { id } = await params;

  let hierarchy;
  try {
    hierarchy = await propertyService.getHierarchy(auth, id);
  } catch {
    notFound();
  }

  const [roomTypesList, roomsResult] = await Promise.all([
    roomService.listRoomTypes(auth, id),
    roomService.listRooms(auth, id, { page: 1, limit: 100 }),
  ]);

  const canWriteProps = hasPermission(auth.role, "properties:write");
  const canWriteRooms = hasPermission(auth.role, "rooms:write");
  const canWriteBeds = hasPermission(auth.role, "beds:write");

  const allFloors = hierarchy.buildings.flatMap((b) =>
    b.floors.map((f) => ({ id: f.id, name: `${b.name} · ${f.name}` })),
  );

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/properties"
      title={`${hierarchy.property.name} (${hierarchy.property.code})`}
      subtitle={hierarchy.property.address}
    >
      <div className="flex items-center justify-between">
        <Link href="/dashboard/properties" className="text-xs font-medium text-indigo-600 hover:underline">
          ← Back to Properties
        </Link>
        <Link
          href={`/dashboard/occupancy?propertyId=${id}`}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          View Occupancy Board
        </Link>
      </div>

      <Panel
        title="Buildings, Blocks & Floors"
        description={`${hierarchy.buildings.length} building(s) configured.`}
      >
        {canWriteProps && (
          <div className="mb-4 space-y-2 border-b border-slate-100 pb-4">
            <AddBuildingForm propertyId={id} />
            <AddBlockOrFloorForm propertyId={id} buildings={hierarchy.buildings} kind="blocks" />
            <AddBlockOrFloorForm propertyId={id} buildings={hierarchy.buildings} kind="floors" />
          </div>
        )}
        {hierarchy.buildings.length === 0 ? (
          <p className="text-sm text-slate-500">No buildings added yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {hierarchy.buildings.map((b) => (
              <div key={b.id} className="rounded-lg border border-slate-200 p-3">
                <h3 className="text-sm font-semibold text-slate-900">{b.name}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Blocks: {b.blocks.length > 0 ? b.blocks.map((blk) => blk.name).join(", ") : "None"}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Floors: {b.floors.length > 0 ? b.floors.map((f) => f.name).join(", ") : "None"}
                </p>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Room Types" description={`${roomTypesList.length} room type(s) configured.`}>
        {canWriteRooms && (
          <div className="mb-4 border-b border-slate-100 pb-4">
            <AddRoomTypeForm propertyId={id} />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {roomTypesList.map((rt) => (
            <span
              key={rt.id}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
            >
              <strong>{rt.name}</strong> · {rt.defaultCapacity} beds · {formatINR(rt.baseMonthlyRate)}
            </span>
          ))}
        </div>
      </Panel>

      <Panel title="Rooms & Beds Setup" description={`${roomsResult.total} room(s) configured.`}>
        {canWriteRooms && (
          <div className="mb-4 space-y-3 border-b border-slate-100 pb-4">
            <AddRoomForm propertyId={id} floors={allFloors} roomTypes={roomTypesList} />
            {canWriteBeds && <AddBedForm propertyId={id} rooms={roomsResult.items} />}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {roomsResult.items.map((room) => (
            <div key={room.id} className="rounded-lg border border-slate-200 p-3">
              <p className="text-sm font-semibold text-slate-900">Room {room.roomNumber}</p>
              <p className="text-xs text-slate-500">Physical Capacity: {room.physicalCapacity}</p>
              <p className="text-xs font-medium text-slate-700">
                Base Rate: {formatINR(room.baseMonthlyRate)}/mo
              </p>
            </div>
          ))}
        </div>
      </Panel>
    </DashboardShell>
  );
}
