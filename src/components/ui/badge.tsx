import type { ReactNode } from "react";

type BadgeVariant = "vacant" | "occupied" | "reserved" | "cleaning" | "maintenance" | "neutral";

const VARIANT_STYLES: Record<BadgeVariant, { classes: string; label: string }> = {
  vacant: {
    classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
    label: "Vacant",
  },
  occupied: {
    classes: "border-indigo-200 bg-indigo-50 text-indigo-800",
    label: "Occupied",
  },
  reserved: {
    classes: "border-amber-200 bg-amber-50 text-amber-800",
    label: "Reserved",
  },
  cleaning: {
    classes: "border-sky-200 bg-sky-50 text-sky-800",
    label: "Cleaning",
  },
  maintenance: {
    classes: "border-rose-200 bg-rose-50 text-rose-800",
    label: "Maintenance",
  },
  neutral: {
    classes: "border-slate-200 bg-slate-100 text-slate-800",
    label: "Info",
  },
};

export function StatusBadge({
  variant,
  children,
}: {
  variant: BadgeVariant;
  children?: ReactNode;
}) {
  const style = VARIANT_STYLES[variant] ?? VARIANT_STYLES.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.classes}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {children ?? style.label}
    </span>
  );
}
