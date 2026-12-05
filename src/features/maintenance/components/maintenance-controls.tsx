"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function CreateTicketForm({
  properties,
}: {
  properties: Array<{ id: string; name: string; code: string }>;
}) {
  const router = useRouter();
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? "");
  const [category, setCategory] = useState("Plumbing");
  const [priority, setPriority] = useState("medium");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (properties.length === 0) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, category, priority, description }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to submit ticket");
        return;
      }
      setDescription("");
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
      <select
        aria-label="Property"
        value={propertyId}
        onChange={(e) => setPropertyId(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        {properties.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} ({p.code})
          </option>
        ))}
      </select>
      <input
        type="text"
        required
        placeholder="Category (e.g. Plumbing, Wi-Fi)"
        aria-label="Ticket category"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <select
        aria-label="Priority"
        value={priority}
        onChange={(e) => setPriority(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
        <option value="emergency">Emergency</option>
      </select>
      <input
        type="text"
        required
        minLength={5}
        placeholder="Describe the issue"
        aria-label="Ticket description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Submitting..." : "Submit Ticket"}
      </button>
    </form>
  );
}

export function TicketStatusSelect({
  ticketId,
  currentStatus,
}: {
  ticketId: string;
  currentStatus: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onChange(nextStatus: string) {
    setPending(true);
    try {
      await fetch(`/api/v1/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <select
      aria-label="Update ticket status"
      value={currentStatus}
      disabled={pending}
      onChange={(e) => onChange(e.target.value)}
      className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
    >
      <option value="open">Open</option>
      <option value="assigned">Assigned</option>
      <option value="in_progress">In Progress</option>
      <option value="resolved">Resolved</option>
      <option value="closed">Closed</option>
      <option value="reopened">Reopened</option>
    </select>
  );
}
