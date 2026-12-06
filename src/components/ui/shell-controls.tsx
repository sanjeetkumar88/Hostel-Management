"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface SearchResults {
  residents: Array<{ id: string; fullName: string; phone: string }>;
  beds: Array<{ id: string; bedCode: string; status: string; propertyId: string }>;
  invoices: Array<{ id: string; invoiceNumber: string; status: string; totalAmount: string }>;
  payments: Array<{ id: string; receiptNumber: string | null; amount: string; status: string }>;
}

export function GlobalCommandBar() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("hm_theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
        setQuickAddOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/reports/search?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) {
          const json = await res.json();
          setResults(json.data);
        }
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    localStorage.setItem("hm_theme", next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Global search"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <span>Search...</span>
          <kbd className="hidden rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline dark:bg-slate-700 dark:text-slate-300">
            Ctrl+K
          </kbd>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setQuickAddOpen((v) => !v)}
            aria-label="Quick add menu"
            className="min-h-[40px] rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            + Quick Add
          </button>
          {quickAddOpen && (
            <div className="absolute right-0 z-40 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <Link
                href="/dashboard/residents"
                onClick={() => setQuickAddOpen(false)}
                className="block rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                + Onboard Resident
              </Link>
              <Link
                href="/dashboard/allocations"
                onClick={() => setQuickAddOpen(false)}
                className="block rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                + Allocate / Transfer Bed
              </Link>
              <Link
                href="/dashboard/finance"
                onClick={() => setQuickAddOpen(false)}
                className="block rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                + Collect Payment
              </Link>
              <Link
                href="/dashboard/maintenance"
                onClick={() => setQuickAddOpen(false)}
                className="block rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                + Maintenance Ticket
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {dark ? "Light" : "Dark"}
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Global search"
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 p-4 pt-20 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="search"
              autoFocus
              aria-label="Search residents, beds, invoices, receipts"
              placeholder="Search resident name, phone, bed code, INV-..., RCPT-..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <div className="mt-3 max-h-72 space-y-3 overflow-y-auto text-xs">
              {loading && <p className="text-slate-500">Searching...</p>}
              {!loading && results && (
                <>
                  {results.residents.length > 0 && (
                    <div>
                      <p className="font-semibold uppercase text-slate-400">Residents</p>
                      {results.residents.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push("/dashboard/residents");
                          }}
                          className="mt-1 flex w-full justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <span className="font-medium text-slate-900 dark:text-slate-100">{r.fullName}</span>
                          <span className="text-slate-500">{r.phone}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {results.beds.length > 0 && (
                    <div>
                      <p className="font-semibold uppercase text-slate-400">Beds</p>
                      {results.beds.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push(`/dashboard/occupancy?propertyId=${b.propertyId}`);
                          }}
                          className="mt-1 flex w-full justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{b.bedCode}</span>
                          <span className="uppercase text-slate-500">{b.status}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {results.invoices.length > 0 && (
                    <div>
                      <p className="font-semibold uppercase text-slate-400">Invoices</p>
                      {results.invoices.map((i) => (
                        <button
                          key={i.id}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push("/dashboard/finance");
                          }}
                          className="mt-1 flex w-full justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{i.invoiceNumber}</span>
                          <span className="text-slate-500">₹{i.totalAmount} · {i.status}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {results.payments.length > 0 && (
                    <div>
                      <p className="font-semibold uppercase text-slate-400">Receipts</p>
                      {results.payments.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push("/dashboard/finance");
                          }}
                          className="mt-1 flex w-full justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{p.receiptNumber ?? p.id.slice(0, 8)}</span>
                          <span className="text-slate-500">₹{p.amount} · {p.status}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {results.residents.length === 0 &&
                    results.beds.length === 0 &&
                    results.invoices.length === 0 &&
                    results.payments.length === 0 && (
                      <p className="py-4 text-center text-slate-500">No matching records found.</p>
                    )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
