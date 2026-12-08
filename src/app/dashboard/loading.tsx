export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="h-6 w-56 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="mt-2 h-3.5 w-80 rounded bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
      <div className="h-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}
