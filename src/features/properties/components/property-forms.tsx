"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function CreatePropertyForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [noticePeriodDays, setNoticePeriodDays] = useState("30");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          code,
          address,
          noticePeriodDays: Number(noticePeriodDays),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to create property");
        return;
      }
      setName("");
      setCode("");
      setAddress("");
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 sm:col-span-2 lg:col-span-5">
          {error}
        </div>
      )}
      <input
        type="text"
        required
        placeholder="Property name"
        aria-label="Property name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      />
      <input
        type="text"
        required
        placeholder="Code (e.g. BLR01)"
        aria-label="Property code"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none"
      />
      <input
        type="text"
        required
        placeholder="Full address"
        aria-label="Property address"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      />
      <input
        type="number"
        min={0}
        max={180}
        required
        aria-label="Notice period days"
        value={noticePeriodDays}
        onChange={(e) => setNoticePeriodDays(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Adding..." : "Add Property"}
      </button>
    </form>
  );
}
