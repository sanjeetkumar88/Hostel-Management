"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function ProvisionOrganizationForm() {
  const router = useRouter();
  const [organizationName, setOrganizationName] = useState("");
  const [mode, setMode] = useState("private_hostel");
  const [planCode, setPlanCode] = useState("starter");
  const [ownerFullName, setOwnerFullName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/platform/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName,
          mode,
          planCode,
          ownerFullName,
          ownerEmail,
          ownerPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to provision organization");
        return;
      }
      setOrganizationName("");
      setOwnerFullName("");
      setOwnerEmail("");
      setOwnerPassword("");
      setMessage(`Provisioned ${json.data?.organization?.name ?? "organization"} (${ownerEmail}).`);
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 sm:col-span-2 lg:col-span-3">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800 sm:col-span-2 lg:col-span-3">
          {message}
        </p>
      )}
      <input
        type="text"
        required
        placeholder="PG / Hostel Organization Name"
        aria-label="Organization name"
        value={organizationName}
        onChange={(e) => setOrganizationName(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <select
        aria-label="Accommodation mode"
        value={mode}
        onChange={(e) => setMode(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="pg">PG (Paying Guest)</option>
        <option value="private_hostel">Private Hostel</option>
        <option value="college">College / University</option>
        <option value="school">School Boarding</option>
        <option value="enterprise">Co-living / Enterprise</option>
      </select>
      <select
        aria-label="Subscription plan"
        value={planCode}
        onChange={(e) => setPlanCode(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="free">Free (10 beds · 1 prop)</option>
        <option value="starter">Starter ₹399 (50 beds · 1 prop)</option>
        <option value="professional">Professional ₹999 (200 beds · 3 props)</option>
        <option value="business">Business ₹2,499 (750 beds · 10 props)</option>
      </select>
      <input
        type="text"
        required
        placeholder="Owner Full Name"
        aria-label="Owner full name"
        value={ownerFullName}
        onChange={(e) => setOwnerFullName(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <input
        type="email"
        required
        placeholder="Owner Email"
        aria-label="Owner email"
        value={ownerEmail}
        onChange={(e) => setOwnerEmail(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <input
        type="password"
        required
        minLength={8}
        placeholder="Owner Initial Password"
        aria-label="Owner initial password"
        value={ownerPassword}
        onChange={(e) => setOwnerPassword(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 sm:col-span-2 lg:col-span-3 lg:w-fit"
      >
        {pending ? "Provisioning..." : "Create PG Organization & Owner"}
      </button>
    </form>
  );
}

export function OrgStatusPlanControl({
  orgId,
  currentStatus,
  currentPlan,
}: {
  orgId: string;
  currentStatus: string;
  currentPlan: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function updateOrg(payload: { status?: string; planCode?: string }) {
    setPending(true);
    try {
      await fetch(`/api/v1/platform/organizations/${orgId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <select
        aria-label="Organization plan"
        value={currentPlan}
        disabled={pending}
        onChange={(e) => updateOrg({ planCode: e.target.value })}
        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
      >
        <option value="free">Free</option>
        <option value="starter">Starter</option>
        <option value="professional">Professional</option>
        <option value="business">Business</option>
      </select>
      <select
        aria-label="Organization status"
        value={currentStatus}
        disabled={pending}
        onChange={(e) => updateOrg({ status: e.target.value })}
        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
      >
        <option value="active">Active</option>
        <option value="grace_period">Grace Period</option>
        <option value="suspended">Suspended</option>
      </select>
    </div>
  );
}
