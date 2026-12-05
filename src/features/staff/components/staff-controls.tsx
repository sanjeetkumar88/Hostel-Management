"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function InviteStaffForm({
  properties,
}: {
  properties: Array<{ id: string; name: string; code: string }>;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [role, setRole] = useState("warden");
  const [propertyScopeType, setPropertyScopeType] = useState<"all" | "selected">("all");
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function toggleProperty(id: string) {
    setSelectedPropertyIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/staff/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          temporaryPassword,
          role,
          propertyScopeType,
          propertyIds: propertyScopeType === "all" ? [] : selectedPropertyIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to invite staff");
        return;
      }
      setFullName("");
      setEmail("");
      setTemporaryPassword("");
      setSelectedPropertyIds([]);
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 sm:col-span-2 lg:col-span-6">
            {error}
          </div>
        )}
        <input
          type="text"
          required
          placeholder="Full name"
          aria-label="Staff full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <input
          type="email"
          required
          placeholder="Email address"
          aria-label="Staff email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder="Temp password"
          aria-label="Temporary password"
          value={temporaryPassword}
          onChange={(e) => setTemporaryPassword(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <select
          aria-label="Staff role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="hostel_admin">Hostel Admin</option>
          <option value="warden">Warden</option>
          <option value="accountant">Accountant</option>
          <option value="maintenance">Maintenance</option>
        </select>
        <select
          aria-label="Property scope"
          value={propertyScopeType}
          onChange={(e) => setPropertyScopeType(e.target.value as "all" | "selected")}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">All Properties</option>
          <option value="selected">Selected Properties</option>
        </select>
        <button
          type="submit"
          disabled={pending}
          className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {pending ? "Inviting..." : "Invite Staff"}
        </button>
      </div>

      {propertyScopeType === "selected" && properties.length > 0 && (
        <div className="flex flex-wrap gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          {properties.map((p) => (
            <label key={p.id} className="inline-flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={selectedPropertyIds.includes(p.id)}
                onChange={() => toggleProperty(p.id)}
              />
              {p.name} ({p.code})
            </label>
          ))}
        </div>
      )}
    </form>
  );
}

export function RevokeStaffButton({ userId }: { userId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onRevoke() {
    setPending(true);
    try {
      await fetch(`/api/v1/staff/${userId}/revoke`, { method: "POST" });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onRevoke}
      disabled={pending}
      className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
    >
      {pending ? "Revoking..." : "Revoke"}
    </button>
  );
}
