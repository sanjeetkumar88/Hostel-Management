"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function OrganizationSettingsForm({
  initialName,
  initialMode,
  initialTimezone,
  canEdit,
}: {
  initialName: string;
  initialMode: string;
  initialTimezone: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [mode, setMode] = useState(initialMode);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/organizations/current", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, mode, timezone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to update organization settings");
        return;
      }
      setMessage("Organization settings updated.");
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-xl space-y-4">
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
          {message}
        </div>
      )}
      <div>
        <label htmlFor="org-name" className="block text-xs font-medium text-slate-700">
          Organization Name
        </label>
        <input
          id="org-name"
          type="text"
          required
          disabled={!canEdit}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
        />
      </div>
      <div>
        <label htmlFor="org-mode" className="block text-xs font-medium text-slate-700">
          Accommodation Mode
        </label>
        <select
          id="org-mode"
          disabled={!canEdit}
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
        >
          <option value="pg">PG (Paying Guest)</option>
          <option value="private_hostel">Private Hostel</option>
          <option value="college">College / University</option>
          <option value="school">School Boarding</option>
          <option value="enterprise">Co-living / Enterprise</option>
        </select>
      </div>
      <div>
        <label htmlFor="org-tz" className="block text-xs font-medium text-slate-700">
          Timezone
        </label>
        <input
          id="org-tz"
          type="text"
          required
          disabled={!canEdit}
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
        />
      </div>
      {canEdit && (
        <button
          type="submit"
          disabled={pending}
          className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {pending ? "Saving..." : "Save Settings"}
        </button>
      )}
    </form>
  );
}
