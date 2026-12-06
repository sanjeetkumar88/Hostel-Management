"use client";

import { useState } from "react";
import Link from "next/link";
import { BedStatusSelect } from "./occupancy-controls";

export interface BoardBedTile {
  id: string;
  bedCode: string;
  status: string;
  isSellable: boolean;
  monthlyRate: string;
  roomNumber: string;
  floorName: string;
  residentName?: string | null;
  residentPhone?: string | null;
}

const STATE_STYLE: Record<string, { label: string; icon: string; tile: string }> = {
  vacant: {
    label: "Vacant",
    icon: "✓",
    tile: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200",
  },
  occupied: {
    label: "Occupied",
    icon: "●",
    tile: "border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200",
  },
  reserved: {
    label: "Reserved",
    icon: "◷",
    tile: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200",
  },
  cleaning: {
    label: "Cleaning",
    icon: "✦",
    tile: "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200",
  },
  maintenance: {
    label: "Maintenance",
    icon: "⚙",
    tile: "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200",
  },
  blocked: {
    label: "Blocked",
    icon: "⊘",
    tile: "border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
  },
};

export function VisualOccupancyBoard({
  beds,
  canWriteBeds,
}: {
  beds: BoardBedTile[];
  canWriteBeds: boolean;
}) {
  const [selectedBed, setSelectedBed] = useState<BoardBedTile | null>(null);

  // Group by Floor -> Room
  const floorMap = new Map<string, Map<string, BoardBedTile[]>>();
  for (const bed of beds) {
    const floor = floorMap.get(bed.floorName) ?? new Map<string, BoardBedTile[]>();
    const roomBeds = floor.get(bed.roomNumber) ?? [];
    roomBeds.push(bed);
    floor.set(bed.roomNumber, roomBeds);
    floorMap.set(bed.floorName, floor);
  }

  return (
    <>
      <div className="space-y-6">
        {Array.from(floorMap.entries()).map(([floorName, roomsMap]) => (
          <div key={floorName} className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {floorName}
            </h3>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from(roomsMap.entries()).map(([roomNumber, roomBeds]) => (
                <div
                  key={roomNumber}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Room {roomNumber}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {roomBeds.filter((b) => b.isSellable).length}/{roomBeds.length} sellable
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {roomBeds.map((bed) => {
                      const style = STATE_STYLE[bed.status] ?? STATE_STYLE.blocked!;
                      return (
                        <div
                          key={bed.id}
                          className={`flex flex-col justify-between rounded-lg border p-2.5 transition ${style.tile}`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedBed(bed)}
                            className="text-left focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-xs font-bold">{bed.bedCode}</span>
                              <span className="text-xs font-semibold">
                                {style.icon} {style.label}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-[11px] font-medium opacity-90">
                              {bed.residentName ?? `₹${Number(bed.monthlyRate).toLocaleString("en-IN")}/mo`}
                            </p>
                          </button>
                          {canWriteBeds && (
                            <div className="mt-2">
                              <BedStatusSelect bedId={bed.id} currentStatus={bed.status} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {selectedBed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Bed ${selectedBed.bedCode} details`}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          onClick={() => setSelectedBed(null)}
        >
          <div
            className="h-full w-full max-w-sm overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <p className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                  Bed {selectedBed.bedCode}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedBed.floorName} · Room {selectedBed.roomNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBed(null)}
                aria-label="Close bed panel"
                className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-semibold capitalize">{selectedBed.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sellable</span>
                <span className="font-semibold">{selectedBed.isSellable ? "Yes" : "No"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Monthly Rate</span>
                <span className="font-semibold">
                  ₹{Number(selectedBed.monthlyRate).toLocaleString("en-IN")}/mo
                </span>
              </div>
              {selectedBed.residentName && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-900 dark:bg-indigo-950/40">
                  <p className="text-xs font-semibold uppercase text-indigo-700 dark:text-indigo-300">
                    Current Resident
                  </p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-slate-100">
                    {selectedBed.residentName}
                  </p>
                  {selectedBed.residentPhone && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {selectedBed.residentPhone}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 space-y-2">
              <p className="text-xs font-semibold uppercase text-slate-500">Quick Actions</p>
              <Link
                href="/dashboard/allocations"
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {selectedBed.status === "vacant"
                  ? "Assign / Reserve This Bed"
                  : "Transfer / Checkout Stay"}
              </Link>
              <Link
                href="/dashboard/finance"
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                View Dues &amp; Collect Payment
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
