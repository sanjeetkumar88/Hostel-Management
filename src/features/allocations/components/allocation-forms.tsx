"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function AllocateBedForm({
  propertyId,
  residents,
  vacantBeds,
}: {
  propertyId: string;
  residents: Array<{ id: string; fullName: string; phone: string }>;
  vacantBeds: Array<{ id: string; bedCode: string; monthlyRate: string }>;
}) {
  const router = useRouter();
  const [residentId, setResidentId] = useState(residents[0]?.id ?? "");
  const effectiveResidentId = residents.some((r) => r.id === residentId)
    ? residentId
    : (residents[0]?.id ?? "");
  const [bedId, setBedId] = useState(vacantBeds[0]?.id ?? "");
  const effectiveBedId = vacantBeds.some((b) => b.id === bedId)
    ? bedId
    : (vacantBeds[0]?.id ?? "");
  const [mode, setMode] = useState<"reserve" | "assign">("reserve");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const agreedMonthlyRate =
    vacantBeds.find((b) => b.id === effectiveBedId)?.monthlyRate ??
    vacantBeds[0]?.monthlyRate ??
    "8500.00";
  const [securityDepositAgreed, setSecurityDepositAgreed] = useState("10000.00");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (residents.length === 0 || vacantBeds.length === 0) {
    return (
      <p className="text-xs text-slate-500">
        Need at least one onboarded resident and one vacant sellable bed in this property to allocate.
      </p>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/allocations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          propertyId,
          residentId: effectiveResidentId,
          bedId: effectiveBedId,
          mode,
          startDate,
          agreedMonthlyRate,
          securityDepositAgreed,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to allocate bed");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 sm:col-span-2 lg:col-span-6">
          {error}
        </div>
      )}
      <select
        aria-label="Resident"
        value={effectiveResidentId}
        onChange={(e) => setResidentId(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        {residents.map((r) => (
          <option key={r.id} value={r.id}>
            {r.fullName} ({r.phone})
          </option>
        ))}
      </select>
      <select
        aria-label="Vacant bed"
        value={effectiveBedId}
        onChange={(e) => setBedId(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        {vacantBeds.map((b) => (
          <option key={b.id} value={b.id}>
            {b.bedCode} (₹{b.monthlyRate})
          </option>
        ))}
      </select>
      <select
        aria-label="Allocation mode"
        value={mode}
        onChange={(e) => setMode(e.target.value as "reserve" | "assign")}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="reserve">Reserve (Hold)</option>
        <option value="assign">Direct Check-in</option>
      </select>
      <input
        type="date"
        required
        aria-label="Start date"
        value={startDate}
        onChange={(e) => setStartDate(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <input
        type="text"
        required
        placeholder="Deposit (INR)"
        aria-label="Security deposit"
        value={securityDepositAgreed}
        onChange={(e) => setSecurityDepositAgreed(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Allocating..." : mode === "assign" ? "Assign & Check In" : "Reserve Bed"}
      </button>
    </form>
  );
}

export function StayActionButtons({
  stayId,
  stayStatus,
}: {
  stayId: string;
  stayStatus: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  if (stayStatus !== "reserved") return null;

  async function handleCheckIn() {
    setPending(true);
    try {
      await fetch(`/api/v1/stays/${stayId}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkInDate: new Date().toISOString().slice(0, 10),
          keysIssued: true,
          rulesAcknowledged: true,
        }),
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleCancel() {
    setPending(true);
    try {
      await fetch(`/api/v1/stays/${stayId}/cancel`, { method: "POST" });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={handleCheckIn}
        disabled={pending}
        className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        Check In
      </button>
      <button
        type="button"
        onClick={handleCancel}
        disabled={pending}
        className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
      >
        Cancel Hold
      </button>
    </div>
  );
}

export function TransferBedControl({
  allocationId,
  allocationStatus,
  vacantBeds,
}: {
  allocationId: string;
  allocationStatus: string;
  vacantBeds: Array<{ id: string; bedCode: string }>;
}) {
  const router = useRouter();
  const [targetBedId, setTargetBedId] = useState(vacantBeds[0]?.id ?? "");
  const effectiveTargetBedId = vacantBeds.some((b) => b.id === targetBedId)
    ? targetBedId
    : (vacantBeds[0]?.id ?? "");
  const [pending, setPending] = useState(false);

  if (allocationStatus !== "active" || vacantBeds.length === 0) return null;

  async function onTransfer() {
    setPending(true);
    try {
      await fetch(`/api/v1/allocations/${allocationId}/transfer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          targetBedId: effectiveTargetBedId,
          effectiveDate: new Date().toISOString().slice(0, 10),
          reason: "Operator-initiated bed transfer",
        }),
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <select
        aria-label="Target transfer bed"
        value={effectiveTargetBedId}
        onChange={(e) => setTargetBedId(e.target.value)}
        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
      >
        {vacantBeds.map((b) => (
          <option key={b.id} value={b.id}>
            {b.bedCode}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onTransfer}
        disabled={pending}
        className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "..." : "Transfer"}
      </button>
    </div>
  );
}
