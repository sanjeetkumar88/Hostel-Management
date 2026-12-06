"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function OnboardResidentForm({
  properties,
}: {
  properties: Array<{ id: string; name: string; code: string }>;
}) {
  const router = useRouter();
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? "");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (properties.length === 0) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          fullName,
          phone,
          ...(email ? { email } : {}),
          emergencyContactName,
          emergencyContactPhone,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to onboard resident");
        return;
      }
      setFullName("");
      setPhone("");
      setEmail("");
      setEmergencyContactName("");
      setEmergencyContactPhone("");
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
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 sm:col-span-2 lg:col-span-3">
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
        placeholder="Resident full name"
        aria-label="Resident full name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <input
        type="tel"
        required
        minLength={10}
        placeholder="Phone number"
        aria-label="Phone number"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <input
        type="email"
        placeholder="Email (optional)"
        aria-label="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <input
        type="text"
        required
        placeholder="Emergency contact name"
        aria-label="Emergency contact name"
        value={emergencyContactName}
        onChange={(e) => setEmergencyContactName(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <input
        type="tel"
        required
        minLength={10}
        placeholder="Emergency contact phone"
        aria-label="Emergency contact phone"
        value={emergencyContactPhone}
        onChange={(e) => setEmergencyContactPhone(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 sm:col-span-2 lg:col-span-3 lg:w-fit"
      >
        {pending ? "Saving..." : "Onboard Resident"}
      </button>
    </form>
  );
}

export function ResidentKycDocumentControl({
  organizationId,
  residentId,
  residentName,
}: {
  organizationId: string;
  residentId: string;
  residentName: string;
}) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [docType, setDocType] = useState<"id_proof" | "agreement" | "other">("id_proof");
  const [verificationStatus, setVerificationStatus] = useState<"pending" | "verified" | "rejected">("verified");
  const [docRef, setDocRef] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      let s3Key = docRef.trim() ? `${organizationId}/residents/${residentId}/${docRef.trim()}` : "";

      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          setError("File exceeds the 5 MB limit.");
          return;
        }
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
        if (!["pdf", "jpg", "jpeg", "png"].includes(ext)) {
          setError("Only PDF, JPG, and PNG files are allowed.");
          return;
        }
        const sigRes = await fetch(`/api/v1/residents/${residentId}/documents/upload-signature`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ docType }),
        });
        if (sigRes.ok) {
          const sigJson = await sigRes.json();
          const sig = sigJson.data;
          if (sig?.uploadUrl && sig?.signature) {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("api_key", sig.apiKey);
            fd.append("timestamp", String(sig.timestamp));
            fd.append("signature", sig.signature);
            fd.append("public_id", sig.publicId);
            fd.append("allowed_formats", (sig.allowedFormats ?? ["pdf", "jpg", "jpeg", "png"]).join(","));
            fd.append("type", "authenticated");
            const cloudRes = await fetch(sig.uploadUrl, { method: "POST", body: fd });
            if (cloudRes.ok) {
              const cloudJson = await cloudRes.json();
              s3Key = cloudJson.public_id ?? s3Key;
            }
          }
        }
        if (!s3Key) {
          s3Key = `${organizationId}/residents/${residentId}/${file.name}`;
        }
      }

      if (!s3Key || s3Key.length < 5) {
        setError("Select a file or enter a document reference (min 5 chars).");
        return;
      }

      const res = await fetch(`/api/v1/residents/${residentId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType,
          s3Key,
          verificationStatus,
          ...(file ? { fileSizeBytes: file.size, mimeType: file.type } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Failed to register document");
        return;
      }
      setDocRef("");
      setFile(null);
      setOpen(false);
      startTransition(() => {
        router.refresh();
      });
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          KYC Docs
        </button>
      ) : (
        <form onSubmit={onSubmit} className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
          <p className="font-semibold text-slate-800">Upload / Verify KYC: {residentName}</p>
          {error && <p className="text-rose-700">{error}</p>}
          <div className="grid gap-1.5 sm:grid-cols-2">
            <select
              aria-label="Document type"
              value={docType}
              onChange={(e) => setDocType(e.target.value as "id_proof" | "agreement" | "other")}
              className="rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="id_proof">ID Proof</option>
              <option value="agreement">Rental Agreement</option>
              <option value="other">Other</option>
            </select>
            <select
              aria-label="Verification status"
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value as "pending" | "verified" | "rejected")}
              className="rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            aria-label="Upload KYC file"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-slate-600"
          />
          <input
            type="text"
            placeholder="Or Document ID / Ref (e.g. DL-2026-881)"
            aria-label="Document reference"
            value={docRef}
            onChange={(e) => setDocRef(e.target.value)}
            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
          />
          <div className="flex gap-1.5">
            <button
              type="submit"
              disabled={pending || isRefreshing}
              className="rounded bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {pending || isRefreshing ? "Saving..." : "Save KYC"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
