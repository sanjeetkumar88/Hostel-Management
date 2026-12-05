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

export function ReconcilePaymentButton({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function onSync() {
    setPending(true);
    setNote(null);
    try {
      const res = await fetch(`/api/v1/payments/${paymentId}/reconcile`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setNote(json.message ?? "Sync failed");
        return;
      }
      if (!json.data?.synced) {
        setNote(json.data?.message ?? "Still pending on Razorpay");
        return;
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={onSync}
        disabled={pending}
        className="rounded border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
      >
        {pending ? "Syncing..." : "Sync Razorpay"}
      </button>
      {note && <span className="text-[11px] text-amber-700">{note}</span>}
    </div>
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

export function CollectOfflinePaymentForm({
  stays,
}: {
  stays: Array<{ stayId: string; residentName: string; bedCode: string }>;
}) {
  const router = useRouter();
  const [stayId, setStayId] = useState(stays[0]?.stayId ?? "");
  const effectiveStayId = stays.some((s) => s.stayId === stayId)
    ? stayId
    : (stays[0]?.stayId ?? "");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [mode, setMode] = useState<"cash" | "upi_offline" | "bank_transfer">("cash");
  const [accountType, setAccountType] = useState<"receivable" | "deposit_liability">("receivable");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (stays.length === 0) {
    return (
      <p className="text-xs text-slate-500">
        No active checked-in stays available to collect payment against.
      </p>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/payments/offline", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          stayId: effectiveStayId,
          amount,
          mode,
          accountType,
          proofS3Key: reference.trim() || undefined,
          autoApprove: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to collect payment");
        return;
      }
      setAmount("");
      setReference("");
      setMessage(`Payment recorded (${json.data?.receiptNumber ?? "captured"}).`);
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
      {error && (
        <p role="alert" className="text-xs text-rose-700 sm:col-span-2 lg:col-span-6">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-xs text-emerald-700 sm:col-span-2 lg:col-span-6">
          {message}
        </p>
      )}
      <select
        aria-label="Resident stay"
        value={effectiveStayId}
        onChange={(e) => setStayId(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
      >
        {stays.map((s) => (
          <option key={s.stayId} value={s.stayId}>
            {s.residentName} ({s.bedCode})
          </option>
        ))}
      </select>
      <input
        type="text"
        required
        placeholder="Amount (INR)"
        aria-label="Payment amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <select
        aria-label="Payment mode"
        value={mode}
        onChange={(e) => setMode(e.target.value as "cash" | "upi_offline" | "bank_transfer")}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
      >
        <option value="cash">Cash</option>
        <option value="upi_offline">Offline UPI</option>
        <option value="bank_transfer">Bank Transfer</option>
      </select>
      <select
        aria-label="Account type"
        value={accountType}
        onChange={(e) => setAccountType(e.target.value as "receivable" | "deposit_liability")}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
      >
        <option value="receivable">Rent / Dues</option>
        <option value="deposit_liability">Security Deposit</option>
      </select>
      <input
        type="text"
        placeholder="Ref / UTR (optional)"
        aria-label="Payment reference"
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-[38px] rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {pending ? "Recording..." : "Collect Payment"}
      </button>
    </form>
  );
}

export function PrintDocumentButton({
  title,
  docNumber,
  residentName,
  rows,
}: {
  title: string;
  docNumber: string;
  residentName: string;
  rows: Array<{ label: string; value: string }>;
}) {
  function onPrint() {
    const win = window.open("", "_blank", "width=720,height=640");
    if (!win) return;
    const rowsHtml = rows
      .map(
        (r) =>
          `<tr><td style="padding:8px 0;color:#475569;border-bottom:1px solid #e2e8f0">${r.label}</td><td style="padding:8px 0;text-align:right;font-weight:600;border-bottom:1px solid #e2e8f0">${r.value}</td></tr>`,
      )
      .join("");
    win.document.write(`<!doctype html><html><head><title>${title} - ${docNumber}</title></head><body style="font-family:system-ui,-apple-system,sans-serif;padding:32px;color:#0f172a;max-width:600px;margin:0 auto">
      <div style="border:1px solid #cbd5e1;border-radius:12px;padding:24px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;border-bottom:2px solid #0f172a;padding-bottom:12px">
          <div>
            <h1 style="margin:0;font-size:18px">${title}</h1>
            <p style="margin:4px 0 0;font-size:12px;color:#64748b">Hostel Management System</p>
          </div>
          <div style="text-align:right">
            <div style="font-family:monospace;font-size:14px;font-weight:700">${docNumber}</div>
            <div style="font-size:11px;color:#64748b">Printed ${new Date().toLocaleDateString("en-IN")}</div>
          </div>
        </div>
        <p style="margin:0 0 16px;font-size:14px"><strong>Resident:</strong> ${residentName}</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px">${rowsHtml}</table>
        <p style="margin:24px 0 0;font-size:11px;color:#64748b;text-align:center">Computer-generated document. No signature required.</p>
      </div>
      <script>window.onload=function(){window.print();}</script>
    </body></html>`);
    win.document.close();
  }

  return (
    <button
      type="button"
      onClick={onPrint}
      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
    >
      Print / PDF
    </button>
  );
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function CollectOnlineRazorpayForm({
  stays,
}: {
  stays: Array<{ stayId: string; residentName: string; bedCode: string }>;
}) {
  const router = useRouter();
  const [stayId, setStayId] = useState(stays[0]?.stayId ?? "");
  const effectiveStayId = stays.some((s) => s.stayId === stayId)
    ? stayId
    : (stays[0]?.stayId ?? "");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"upi_online" | "card_online" | "netbanking">("upi_online");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (stays.length === 0) return null;

  async function loadRazorpayScript(): Promise<boolean> {
    if (window.Razorpay) return true;
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/payments/online/initiate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          stayId: effectiveStayId,
          amount,
          mode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to initiate Razorpay order");
        return;
      }

      const gateway = json.data?.gateway;
      if (gateway?.provider !== "razorpay" || !gateway?.keyId) {
        setMessage(`Order created (${gateway?.providerOrderId ?? "pending"}).`);
        router.refresh();
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError("Failed to load Razorpay Checkout script.");
        return;
      }

      const selectedStay = stays.find((s) => s.stayId === effectiveStayId);
      const rzp = new window.Razorpay({
        key: gateway.keyId,
        amount: gateway.amountPaise,
        currency: gateway.currency ?? "INR",
        order_id: gateway.providerOrderId,
        name: "HostelOS",
        description: `Rent payment for ${selectedStay?.residentName ?? "Resident"} (${selectedStay?.bedCode ?? ""})`,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/v1/payments/online/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          if (verifyRes.ok) {
            setAmount("");
            setMessage(`Razorpay payment captured (${response.razorpay_payment_id}).`);
            router.refresh();
          } else {
            const vJson = await verifyRes.json().catch(() => ({}));
            setError(vJson.message ?? "Razorpay signature verification failed");
          }
        },
      });
      rzp.open();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {error && (
        <p role="alert" className="text-xs text-rose-700 sm:col-span-2 lg:col-span-4">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-xs text-emerald-700 sm:col-span-2 lg:col-span-4">
          {message}
        </p>
      )}
      <select
        aria-label="Online payment resident stay"
        value={effectiveStayId}
        onChange={(e) => setStayId(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
      >
        {stays.map((s) => (
          <option key={s.stayId} value={s.stayId}>
            {s.residentName} ({s.bedCode})
          </option>
        ))}
      </select>
      <input
        type="text"
        required
        placeholder="Amount (INR)"
        aria-label="Online payment amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
      />
      <select
        aria-label="Online payment mode"
        value={mode}
        onChange={(e) => setMode(e.target.value as "upi_online" | "card_online" | "netbanking")}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
      >
        <option value="upi_online">Razorpay UPI</option>
        <option value="card_online">Razorpay Card</option>
        <option value="netbanking">Razorpay NetBanking</option>
      </select>
      <button
        type="submit"
        disabled={pending}
        className="min-h-[38px] rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Creating Order..." : "Pay Online (Razorpay)"}
      </button>
    </form>
  );
}
