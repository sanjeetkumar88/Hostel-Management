"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export function OccupancyFilterBar({
  properties,
  selectedPropertyId,
  selectedStatus,
}: {
  properties: Array<{ id: string; name: string; code: string }>;
  selectedPropertyId: string;
  selectedStatus: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`/dashboard/occupancy?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        aria-label="Filter by property"
        value={selectedPropertyId}
        onChange={(e) => updateParam("propertyId", e.target.value)}
        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
      >
        {properties.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} ({p.code})
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by bed status"
        value={selectedStatus}
        onChange={(e) => updateParam("status", e.target.value)}
        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
      >
        <option value="">All States</option>
        <option value="vacant">Vacant</option>
        <option value="occupied">Occupied</option>
        <option value="reserved">Reserved</option>
        <option value="cleaning">Cleaning</option>
        <option value="maintenance">Maintenance</option>
      </select>
    </div>
  );
}

export function BedStatusSelect({
  bedId,
  currentStatus,
}: {
  bedId: string;
  currentStatus: string;
}) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const [pending, setPending] = useState(false);

  if (currentStatus === "occupied" || currentStatus === "reserved") {
    return null;
  }

  async function onStatusChange(nextStatus: string) {
    setPending(true);
    try {
      await fetch(`/api/v1/beds/${bedId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      startTransition(() => {
        router.refresh();
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <select
      aria-label="Change bed status"
      value={currentStatus}
      disabled={pending || isRefreshing}
      onChange={(e) => onStatusChange(e.target.value)}
      className="mt-2 w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
    >
      <option value="vacant">Mark Vacant</option>
      <option value="cleaning">Mark Cleaning</option>
      <option value="maintenance">Mark Maintenance</option>
    </select>
  );
}
