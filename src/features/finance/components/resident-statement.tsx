"use client";

import { useEffect, useState } from "react";

interface LedgerEntryRow {
  id: string;
  accountType: string;
  entryType: string;
  amount: string;
  description: string;
  createdAt: string;
}

export function ResidentLedgerStatement({
  stays,
}: {
  stays: Array<{ stayId: string; residentName: string; bedCode: string }>;
}) {
  const [stayId, setStayId] = useState(stays[0]?.stayId ?? "");
  const [entries, setEntries] = useState<LedgerEntryRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!stayId) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/v1/stays/${stayId}/ledger`)
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json?.data?.entries) {
          setEntries(json.data.entries);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [stayId]);

  if (stays.length === 0) return null;

  let runningReceivablePaise = 0;
  let runningDepositPaise = 0;

  const statementRows = entries.map((e) => {
    const paise = Math.round(Number(e.amount) * 100);
    if (e.accountType === "receivable") {
      if (e.entryType === "charge" || e.entryType === "opening_balance") {
        runningReceivablePaise += paise;
      } else {
        runningReceivablePaise -= paise;
      }
    } else if (e.accountType === "deposit_liability") {
      if (e.entryType === "deposit_received") runningDepositPaise += paise;
      else runningDepositPaise -= paise;
    }
    return {
      ...e,
      runningReceivable: (runningReceivablePaise / 100).toFixed(2),
      runningDeposit: (runningDepositPaise / 100).toFixed(2),
    };
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          aria-label="Select resident statement"
          value={stayId}
          onChange={(e) => setStayId(e.target.value)}
          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          {stays.map((s) => (
            <option key={s.stayId} value={s.stayId}>
              {s.residentName} ({s.bedCode})
            </option>
          ))}
        </select>
        <div className="flex gap-4 text-xs">
          <span>
            Net Dues:{" "}
            <strong className="text-rose-700 dark:text-rose-400">
              ₹{(Math.max(0, runningReceivablePaise) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </strong>
          </span>
          <span>
            Deposit Held:{" "}
            <strong className="text-emerald-700 dark:text-emerald-400">
              ₹{(Math.max(0, runningDepositPaise) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </strong>
          </span>
        </div>
      </div>

      {loading ? (
        <p className="py-4 text-xs text-slate-500">Loading statement...</p>
      ) : statementRows.length === 0 ? (
        <p className="py-4 text-xs text-slate-500">No ledger entries posted for this stay yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500 dark:border-slate-800">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Description</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 pr-3 text-right">Dues Bal</th>
                <th className="py-2 text-right">Deposit Bal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {statementRows.map((row) => (
                <tr key={row.id}>
                  <td className="py-2 pr-3 text-slate-500">
                    {new Date(row.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="py-2 pr-3 font-medium capitalize">
                    {row.entryType.replace("_", " ")}
                  </td>
                  <td className="py-2 pr-3">{row.description}</td>
                  <td className="py-2 pr-3 text-right font-mono">
                    ₹{Number(row.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2 pr-3 text-right font-mono font-semibold">
                    ₹{Number(row.runningReceivable).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2 text-right font-mono font-semibold">
                    ₹{Number(row.runningDeposit).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
