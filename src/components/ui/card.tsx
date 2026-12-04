import type { ReactNode } from "react";

export function StatCard({
  title,
  value,
  subtitle,
  accent = "default",
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  accent?: "default" | "emerald" | "indigo" | "amber" | "rose";
}) {
  const accentBorder: Record<string, string> = {
    default: "border-slate-200",
    emerald: "border-l-4 border-l-emerald-500 border-slate-200",
    indigo: "border-l-4 border-l-indigo-500 border-slate-200",
    amber: "border-l-4 border-l-amber-500 border-slate-200",
    rose: "border-l-4 border-l-rose-500 border-slate-200",
  };

  return (
    <div className={`rounded-xl border bg-white p-4 shadow-xs ${accentBorder[accent]}`}>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
      <p className="mt-1.5 text-2xl font-bold text-slate-900">{value}</p>
      {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {description && <p className="text-xs text-slate-500">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <div className="p-4 sm:p-6">{children}</div>
    </section>
  );
}
