"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function AddBuildingForm({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`/api/v1/properties/${propertyId}/buildings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, sortOrder: 0 }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to add building");
        return;
      }
      setName("");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
      {error && <p className="w-full text-xs text-rose-700">{error}</p>}
      <input
        type="text"
        required
        placeholder="Building name (e.g. Main Wing)"
        aria-label="Building name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Adding..." : "Add Building"}
      </button>
    </form>
  );
}

export function AddBlockOrFloorForm({
  propertyId,
  buildings,
  kind,
}: {
  propertyId: string;
  buildings: Array<{ id: string; name: string }>;
  kind: "blocks" | "floors";
}) {
  const router = useRouter();
  const [buildingId, setBuildingId] = useState(buildings[0]?.id ?? "");
  const effectiveBuildingId = buildings.some((b) => b.id === buildingId)
    ? buildingId
    : (buildings[0]?.id ?? "");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (buildings.length === 0) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`/api/v1/properties/${propertyId}/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buildingId: effectiveBuildingId, name, sortOrder: 0 }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? `Failed to add ${kind.slice(0, -1)}`);
        return;
      }
      setName("");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
      {error && <p className="w-full text-xs text-rose-700">{error}</p>}
      <select
        aria-label="Select building"
        value={effectiveBuildingId}
        onChange={(e) => setBuildingId(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
      >
        {buildings.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
      <input
        type="text"
        required
        placeholder={kind === "blocks" ? "Block name (e.g. Block A)" : "Floor name (e.g. 1st Floor)"}
        aria-label={kind === "blocks" ? "Block name" : "Floor name"}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-50"
      >
        {pending ? "Adding..." : kind === "blocks" ? "Add Block" : "Add Floor"}
      </button>
    </form>
  );
}

export function AddRoomTypeForm({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [defaultCapacity, setDefaultCapacity] = useState("2");
  const [baseMonthlyRate, setBaseMonthlyRate] = useState("8500.00");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`/api/v1/properties/${propertyId}/room-types`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          defaultCapacity: Number(defaultCapacity),
          baseMonthlyRate,
          amenities: [],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to add room type");
        return;
      }
      setName("");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-4">
      {error && <p className="text-xs text-rose-700 sm:col-span-4">{error}</p>}
      <input
        type="text"
        required
        placeholder="Type (e.g. 2-Sharing AC)"
        aria-label="Room type name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <input
        type="number"
        min={1}
        max={20}
        required
        aria-label="Default capacity"
        value={defaultCapacity}
        onChange={(e) => setDefaultCapacity(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <input
        type="text"
        required
        placeholder="Monthly rate (INR)"
        aria-label="Monthly rate"
        value={baseMonthlyRate}
        onChange={(e) => setBaseMonthlyRate(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Adding..." : "Add Room Type"}
      </button>
    </form>
  );
}

export function AddRoomForm({
  propertyId,
  floors,
  roomTypes,
}: {
  propertyId: string;
  floors: Array<{ id: string; name: string }>;
  roomTypes: Array<{ id: string; name: string; defaultCapacity: number; baseMonthlyRate: string }>;
}) {
  const router = useRouter();
  const [floorId, setFloorId] = useState(floors[0]?.id ?? "");
  const effectiveFloorId = floors.some((f) => f.id === floorId) ? floorId : (floors[0]?.id ?? "");
  const [roomTypeId, setRoomTypeId] = useState(roomTypes[0]?.id ?? "");
  const effectiveRoomTypeId = roomTypes.some((rt) => rt.id === roomTypeId)
    ? roomTypeId
    : (roomTypes[0]?.id ?? "");
  const [roomNumber, setRoomNumber] = useState("");
  const [physicalCapacity, setPhysicalCapacity] = useState(
    String(roomTypes[0]?.defaultCapacity ?? 2),
  );
  const [baseMonthlyRate, setBaseMonthlyRate] = useState(
    roomTypes[0]?.baseMonthlyRate ?? "8500.00",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (floors.length === 0) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`/api/v1/properties/${propertyId}/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          floorId: effectiveFloorId,
          ...(effectiveRoomTypeId ? { roomTypeId: effectiveRoomTypeId } : {}),
          roomNumber,
          physicalCapacity: Number(physicalCapacity),
          baseMonthlyRate,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to add room");
        return;
      }
      setRoomNumber("");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {error && <p className="text-xs text-rose-700 sm:col-span-3 lg:col-span-6">{error}</p>}
      <select
        aria-label="Floor"
        value={effectiveFloorId}
        onChange={(e) => setFloorId(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
      >
        {floors.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      <select
        aria-label="Room Type"
        value={effectiveRoomTypeId}
        onChange={(e) => setRoomTypeId(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
      >
        <option value="">Custom</option>
        {roomTypes.map((rt) => (
          <option key={rt.id} value={rt.id}>
            {rt.name}
          </option>
        ))}
      </select>
      <input
        type="text"
        required
        placeholder="Room # (e.g. 101)"
        aria-label="Room number"
        value={roomNumber}
        onChange={(e) => setRoomNumber(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <input
        type="number"
        min={1}
        max={20}
        required
        aria-label="Physical capacity"
        value={physicalCapacity}
        onChange={(e) => setPhysicalCapacity(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <input
        type="text"
        required
        aria-label="Base monthly rate"
        value={baseMonthlyRate}
        onChange={(e) => setBaseMonthlyRate(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Adding..." : "Add Room"}
      </button>
    </form>
  );
}

export function AddBedForm({
  propertyId,
  rooms,
}: {
  propertyId: string;
  rooms: Array<{ id: string; roomNumber: string; baseMonthlyRate: string }>;
}) {
  const router = useRouter();
  const [roomId, setRoomId] = useState(rooms[0]?.id ?? "");
  const effectiveRoomId = rooms.some((r) => r.id === roomId) ? roomId : (rooms[0]?.id ?? "");
  const [bedCode, setBedCode] = useState("");
  const [monthlyRate, setMonthlyRate] = useState(rooms[0]?.baseMonthlyRate ?? "8500.00");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (rooms.length === 0) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`/api/v1/properties/${propertyId}/beds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: effectiveRoomId, bedCode, monthlyRate, isSellable: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to add bed");
        return;
      }
      setBedCode("");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-4">
      {error && <p className="text-xs text-rose-700 sm:col-span-4">{error}</p>}
      <select
        aria-label="Room"
        value={effectiveRoomId}
        onChange={(e) => setRoomId(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
      >
        {rooms.map((r) => (
          <option key={r.id} value={r.id}>
            Room {r.roomNumber}
          </option>
        ))}
      </select>
      <input
        type="text"
        required
        placeholder="Bed code (e.g. 101-A)"
        aria-label="Bed code"
        value={bedCode}
        onChange={(e) => setBedCode(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <input
        type="text"
        required
        aria-label="Bed monthly rate"
        value={monthlyRate}
        onChange={(e) => setMonthlyRate(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {pending ? "Adding..." : "Add Bed"}
      </button>
    </form>
  );
}
