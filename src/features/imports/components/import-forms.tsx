"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const SAMPLE_CSV = `fullName,phone,email,bedCode,startDate,endDate,stayStatus,monthlyRate,openingBalance,emergencyContactName,emergencyContactPhone
Aarav Mehta,9876543210,aarav@example.com,101-A,2026-12-01,,active,8500.00,2500.00,Suresh Mehta,9876543211
Rohan Verma,9876500001,rohan@example.com,101-A,2025-06-01,2026-05-31,checked_out,8000.00,0.00,Anil Verma,9876500002`;

export function BulkImportUploadForm({
  properties,
}: {
  properties: Array<{ id: string; name: string; code: string }>;
}) {
  const router = useRouter();
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? "");
  const [fileName, setFileName] = useState("residents-import.csv");
  const [csvContent, setCsvContent] = useState(SAMPLE_CSV);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (properties.length === 0) return null;

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const text = await file.text();
    setFileName(file.name);
    setCsvContent(text);
  }

  function downloadTemplate() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "residents-historical-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/imports/dry-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, fileName, csvContent }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Dry-run validation failed");
        return;
      }
      router.push(`/dashboard/imports?batchId=${json.data.batch.id}`);
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <select
          aria-label="Target property"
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
          aria-label="Import file name"
          value={fileName}
          onChange={(e) => setFileName(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
        <div className="space-y-1">
          <label htmlFor="csv-sheet-upload" className="block text-xs font-medium text-slate-700">
            Upload CSV Sheet (.csv exported from Excel / Google Sheets)
          </label>
          <input
            id="csv-sheet-upload"
            type="file"
            accept=".csv,text/csv"
            onChange={onFileChange}
            className="block text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
          />
        </div>
        <button
          type="button"
          onClick={downloadTemplate}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          Download CSV Template
        </button>
      </div>
      <textarea
        rows={5}
        required
        aria-label="CSV content"
        value={csvContent}
        onChange={(e) => setCsvContent(e.target.value)}
        className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Validating..." : "Run Dry-Run Preview (Staging)"}
      </button>
    </form>
  );
}

export function CommitImportButton({ batchId }: { batchId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onCommit() {
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`/api/v1/imports/${batchId}/commit`, {
        method: "POST",
        headers: { "Idempotency-Key": `commit-${batchId}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Commit failed");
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
    <div className="space-y-2">
      {error && (
        <p role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={onCommit}
        disabled={pending}
        className="min-h-[40px] rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {pending ? "Committing..." : "Commit Valid Staged Rows"}
      </button>
    </div>
  );
}

const SAMPLE_INVENTORY_CSV = `buildingName,blockName,floorName,floorNumber,roomTypeName,baseMonthlyRate,roomNumber,capacity,bedCodes
Main Wing,Wing East,1st Floor,1,2-Sharing,8500.00,101,2,101-A;101-B
Main Wing,Wing East,1st Floor,1,3-Sharing,7000.00,102,3,102-A;102-B;102-C`;

interface InventoryPreviewRow {
  rowNumber: number;
  buildingName: string;
  blockName: string;
  floorName: string;
  roomTypeName: string;
  roomNumber: string;
  bedCodes: string[];
  validationStatus: "valid" | "invalid";
  errorMessage: string | null;
}

export function RoomInventoryImportForm({
  properties,
}: {
  properties: Array<{ id: string; name: string; code: string }>;
}) {
  const router = useRouter();
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? "");
  const [csvContent, setCsvContent] = useState(SAMPLE_INVENTORY_CSV);
  const [preview, setPreview] = useState<{
    totalRows: number;
    validRows: number;
    errorRows: number;
    totalNewBeds: number;
    rows: InventoryPreviewRow[];
  } | null>(null);
  const [commitResult, setCommitResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (properties.length === 0) return null;

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setCommitResult(null);
    setPreview(null);
    const text = await file.text();
    setCsvContent(text);
  }

  function downloadTemplate() {
    const blob = new Blob([SAMPLE_INVENTORY_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rooms-beds-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onDryRun(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCommitResult(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/imports/inventory/dry-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, csvContent }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Inventory dry-run failed");
        return;
      }
      setPreview(json.data);
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  async function onCommit() {
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/imports/inventory/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, csvContent }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Inventory commit failed");
        return;
      }
      setCommitResult(json.message ?? "Rooms and beds imported");
      setPreview(null);
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onDryRun} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}
        {commitResult && (
          <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-medium text-emerald-800">
            {commitResult}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            aria-label="Target property for rooms"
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
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={downloadTemplate}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Download Room CSV Template
            </button>
          </div>
        </div>
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
          <label htmlFor="inventory-csv-upload" className="mb-1 block text-xs font-medium text-slate-700">
            Upload Rooms & Beds CSV Sheet (.csv)
          </label>
          <input
            id="inventory-csv-upload"
            type="file"
            accept=".csv,text/csv"
            onChange={onFileChange}
            className="block text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
          />
        </div>
        <textarea
          rows={5}
          required
          aria-label="Room inventory CSV content"
          value={csvContent}
          onChange={(e) => setCsvContent(e.target.value)}
          className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs"
        />
        <button
          type="submit"
          disabled={pending}
          className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {pending ? "Validating..." : "Preview Rooms & Beds (Dry Run)"}
        </button>
      </form>

      {preview && (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-700">
              Total: {preview.totalRows} · Valid: {preview.validRows} · Errors: {preview.errorRows} · New Beds: {preview.totalNewBeds}
            </p>
            {preview.validRows > 0 && (
              <button
                type="button"
                onClick={onCommit}
                disabled={pending}
                className="min-h-[36px] rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {pending ? "Committing..." : "Commit Rooms & Beds"}
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 uppercase text-slate-500">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Building / Block</th>
                  <th className="py-2 pr-3">Floor</th>
                  <th className="py-2 pr-3">Room</th>
                  <th className="py-2 pr-3">Beds</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {preview.rows.map((r) => (
                  <tr key={r.rowNumber}>
                    <td className="py-2 pr-3 font-mono">{r.rowNumber}</td>
                    <td className="py-2 pr-3">
                      {r.buildingName}
                      {r.blockName ? ` / ${r.blockName}` : ""}
                    </td>
                    <td className="py-2 pr-3">{r.floorName}</td>
                    <td className="py-2 pr-3 font-mono">
                      {r.roomNumber} ({r.roomTypeName})
                    </td>
                    <td className="py-2 pr-3 font-mono">{r.bedCodes.join(", ")}</td>
                    <td className="py-2 pr-3 font-semibold">{r.validationStatus}</td>
                    <td className="py-2 text-slate-600">{r.errorMessage ?? "Ready"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
