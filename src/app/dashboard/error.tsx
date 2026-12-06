"use client";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="max-w-md rounded-xl border border-rose-200 bg-white p-6 text-center shadow-xs dark:border-rose-900 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Unable to load workspace
        </h2>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
          {error.message || "A temporary server or network error occurred."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-4 min-h-[44px] rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
