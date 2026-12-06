"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

const DRAFT_KEY = "hm_onboarding_draft_v1";

interface StepperDraft {
  propertyId: string;
  fullName: string;
  phone: string;
  email: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  docType: "id_proof" | "agreement" | "other";
  docRef: string;
  bedId: string;
  startDate: string;
  securityDepositAgreed: string;
  depositCollectedNow: string;
}

export function ResidentOnboardingStepper({
  organizationId,
  properties,
  vacantBeds,
}: {
  organizationId: string;
  properties: Array<{ id: string; name: string; code: string }>;
  vacantBeds: Array<{ id: string; propertyId: string; bedCode: string; monthlyRate: string }>;
}) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<StepperDraft>({
    propertyId: properties[0]?.id ?? "",
    fullName: "",
    phone: "",
    email: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    docType: "id_proof",
    docRef: "",
    bedId: "",
    startDate: new Date().toISOString().slice(0, 10),
    securityDepositAgreed: "10000.00",
    depositCollectedNow: "0.00",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<StepperDraft>;
        setDraft((prev) => ({
          ...prev,
          ...parsed,
          propertyId: properties.some((p) => p.id === parsed.propertyId)
            ? parsed.propertyId!
            : prev.propertyId,
        }));
      }
    } catch {
      // Ignore corrupt draft
    }
  }, [properties]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [draft]);

  if (properties.length === 0) return null;

  const propBeds = vacantBeds.filter((b) => b.propertyId === draft.propertyId);
  const selectedBed = propBeds.find((b) => b.id === draft.bedId);

  function updateField<K extends keyof StepperDraft>(key: K, val: StepperDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: val }));
  }

  function nextStep() {
    setError(null);
    if (step === 1) {
      if (draft.fullName.trim().length < 2 || draft.phone.trim().length < 10) {
        setError("Enter resident full name and a valid 10+ digit phone number.");
        return;
      }
      if (draft.emergencyContactName.trim().length < 2 || draft.emergencyContactPhone.trim().length < 10) {
        setError("Enter emergency contact name and 10+ digit phone number.");
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
  }

  async function onSubmit() {
    setError(null);
    setSuccess(null);
    setPending(true);
    try {
      // 1. Onboard resident (resumable by phone)
      const resRes = await fetch("/api/v1/residents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: draft.propertyId,
          fullName: draft.fullName.trim(),
          phone: draft.phone.trim(),
          ...(draft.email.trim() ? { email: draft.email.trim() } : {}),
          emergencyContactName: draft.emergencyContactName.trim(),
          emergencyContactPhone: draft.emergencyContactPhone.trim(),
        }),
      });
      const resJson = await resRes.json().catch(() => null);
      if (!resRes.ok) {
        setError(resJson?.message ?? "Failed to save resident details.");
        return;
      }
      const residentId = resJson.data.id as string;

      // 2. Optional KYC document registration
      if (draft.docRef.trim().length >= 5) {
        await fetch(`/api/v1/residents/${residentId}/documents`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            docType: draft.docType,
            s3Key: `${organizationId}/residents/${residentId}/${draft.docRef.trim()}`,
            verificationStatus: "verified",
          }),
        });
      }

      // 3. Optional Bed Allocation (Direct Check-in)
      let stayId: string | null = null;
      if (selectedBed) {
        const allocRes = await fetch("/api/v1/allocations", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            propertyId: draft.propertyId,
            residentId,
            bedId: selectedBed.id,
            mode: "assign",
            startDate: draft.startDate,
            agreedMonthlyRate: selectedBed.monthlyRate,
            securityDepositAgreed: draft.securityDepositAgreed,
          }),
        });
        const allocJson = await allocRes.json().catch(() => null);
        if (!allocRes.ok) {
          setError(allocJson?.message ?? "Resident saved, but bed allocation failed.");
          return;
        }
        stayId = allocJson.data?.stay?.id ?? null;
      }

      // 4. Optional Security Deposit Collection
      if (stayId && Number(draft.depositCollectedNow) > 0) {
        await fetch("/api/v1/payments/offline", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            stayId,
            amount: draft.depositCollectedNow,
            mode: "cash",
            accountType: "deposit_liability",
            autoApprove: true,
          }),
        });
      }

      localStorage.removeItem(DRAFT_KEY);
      setSuccess(`Onboarded ${draft.fullName}${selectedBed ? ` into Bed ${selectedBed.bedCode}` : ""}.`);
      setStep(1);
      setDraft((prev) => ({
        ...prev,
        fullName: "",
        phone: "",
        email: "",
        emergencyContactName: "",
        emergencyContactPhone: "",
        docRef: "",
        bedId: "",
        depositCollectedNow: "0.00",
      }));
      startTransition(() => router.refresh());
    } catch {
      setError("Network error. Your draft is preserved — please retry.");
    } finally {
      setPending(false);
    }
  }

  const stepLabels = ["1. Details", "2. Documents", "3. Bed & Rent", "4. Deposit", "5. Review"];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {stepLabels.map((label, idx) => {
          const num = idx + 1;
          const active = step === num;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setStep(num)}
              className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                active
                  ? "bg-indigo-600 text-white"
                  : num < step
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          {success}
        </div>
      )}

      {step === 1 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="step-prop" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Property
            </label>
            <select
              id="step-prop"
              value={draft.propertyId}
              onChange={(e) => updateField("propertyId", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="step-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Resident Full Name
            </label>
            <input
              id="step-name"
              type="text"
              value={draft.fullName}
              onChange={(e) => updateField("fullName", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="step-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Phone Number
            </label>
            <input
              id="step-phone"
              type="tel"
              value={draft.phone}
              onChange={(e) => updateField("phone", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="step-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Email (optional)
            </label>
            <input
              id="step-email"
              type="email"
              value={draft.email}
              onChange={(e) => updateField("email", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="step-ec-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Emergency Contact Name
            </label>
            <input
              id="step-ec-name"
              type="text"
              value={draft.emergencyContactName}
              onChange={(e) => updateField("emergencyContactName", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="step-ec-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Emergency Contact Phone
            </label>
            <input
              id="step-ec-phone"
              type="tel"
              value={draft.emergencyContactPhone}
              onChange={(e) => updateField("emergencyContactPhone", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="step-doctype" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Document Type
            </label>
            <select
              id="step-doctype"
              value={draft.docType}
              onChange={(e) => updateField("docType", e.target.value as StepperDraft["docType"])}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="id_proof">ID Proof (Passport / DL / Voter ID)</option>
              <option value="agreement">Signed Rental Agreement</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label htmlFor="step-docref" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Document Reference ID (optional, min 5 chars)
            </label>
            <input
              id="step-docref"
              type="text"
              placeholder="e.g. DL-2026-88412"
              value={draft.docRef}
              onChange={(e) => updateField("docRef", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="step-bed" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Assign Vacant Bed (optional)
            </label>
            <select
              id="step-bed"
              value={draft.bedId}
              onChange={(e) => updateField("bedId", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">Skip bed assignment for now</option>
              {propBeds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bedCode} (₹{Number(b.monthlyRate).toLocaleString("en-IN")}/mo)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="step-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Check-In Date
            </label>
            <input
              id="step-start"
              type="date"
              value={draft.startDate}
              onChange={(e) => updateField("startDate", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="step-dep-agreed" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Agreed Security Deposit (INR)
            </label>
            <input
              id="step-dep-agreed"
              type="text"
              value={draft.securityDepositAgreed}
              onChange={(e) => updateField("securityDepositAgreed", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="step-dep-now" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Deposit Collected Now (Cash INR)
            </label>
            <input
              id="step-dep-now"
              type="text"
              value={draft.depositCollectedNow}
              onChange={(e) => updateField("depositCollectedNow", e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-900/60">
          <p className="font-bold text-slate-900 dark:text-slate-100">Review Onboarding Summary</p>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2">
            <div><dt className="text-slate-500">Resident</dt><dd className="font-semibold">{draft.fullName} ({draft.phone})</dd></div>
            <div><dt className="text-slate-500">Emergency Contact</dt><dd className="font-semibold">{draft.emergencyContactName} ({draft.emergencyContactPhone})</dd></div>
            <div><dt className="text-slate-500">KYC Ref</dt><dd className="font-semibold">{draft.docRef || "Skipped"}</dd></div>
            <div><dt className="text-slate-500">Bed &amp; Deposit</dt><dd className="font-semibold">{selectedBed ? `${selectedBed.bedCode} @ ₹${selectedBed.monthlyRate}` : "No bed yet"} · Collected ₹{draft.depositCollectedNow}</dd></div>
          </dl>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          disabled={step === 1 || pending}
          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          Back
        </button>
        {step < 5 ? (
          <button
            type="button"
            onClick={nextStep}
            className="min-h-[40px] rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Continue
          </button>
        ) : (
          <button
            type="button"
            onClick={onSubmit}
            disabled={pending || isRefreshing}
            className="min-h-[44px] rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {pending || isRefreshing ? "Saving..." : "Complete Onboarding"}
          </button>
        )}
      </div>
    </div>
  );
}
