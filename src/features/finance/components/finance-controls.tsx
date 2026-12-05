"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function RunBillingCycleForm({
  propertyId,
}: {
  propertyId: string;
}) {
  const router = useRouter();
  const [billingCycle, setBillingCycle] = useState(new Date().toISOString().slice(0, 7));
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/billing/runs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `billing-${propertyId}-${billingCycle}`,
        },
        body: JSON.stringify({ propertyId, billingCycle, dueDate }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Billing run failed");
        return;
      }
      setMessage(json.message);
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      {error && <p className="w-full text-xs text-rose-700">{error}</p>}
      {message && <p className="w-full text-xs text-emerald-700">{message}</p>}
      <div>
        <label htmlFor="cycle" className="block text-xs font-medium text-slate-600">
          Cycle (YYYY-MM)
        </label>
        <input
          id="cycle"
          type="month"
          required
          value={billingCycle}
          onChange={(e) => setBillingCycle(e.target.value)}
          className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        />
      </div>
      <div>
        <label htmlFor="dueDate" className="block text-xs font-medium text-slate-600">
          Due Date
        </label>
        <input
          id="dueDate"
          type="date"
          required
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="min-h-[38px] rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Running..." : "Generate Cycle Invoices"}
      </button>
    </form>
  );
}

export function ApprovePaymentButton({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onApprove() {
    setPending(true);
    try {
      await fetch(`/api/v1/payments/${paymentId}/approve`, { method: "POST" });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onApprove}
      disabled={pending}
      className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
    >
      {pending ? "..." : "Approve"}
    </button>
  );
}

export function RecordExpenseForm({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const [category, setCategory] = useState("Electricity");
  const [vendorName, setVendorName] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, category, vendorName, amount, expenseDate }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to record expense");
        return;
      }
      setVendorName("");
      setAmount("");
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-5">
      {error && <p className="text-xs text-rose-700 sm:col-span-5">{error}</p>}
      <input
        type="text"
        required
        placeholder="Category"
        aria-label="Expense category"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <input
        type="text"
        required
        placeholder="Vendor name"
        aria-label="Vendor name"
        value={vendorName}
        onChange={(e) => setVendorName(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <input
        type="text"
        required
        placeholder="Amount (INR)"
        aria-label="Expense amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <input
        type="date"
        required
        aria-label="Expense date"
        value={expenseDate}
        onChange={(e) => setExpenseDate(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-50"
      >
        {pending ? "Saving..." : "Record Expense"}
      </button>
    </form>
  );
}
