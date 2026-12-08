import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { DashboardLayoutShell } from "@/components/ui/dashboard-shell";
import { requireAuth } from "@/shared/auth/session-context";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  let auth;
  try {
    auth = await requireAuth();
  } catch {
    redirect("/login");
  }

  if (auth.role === "resident") {
    redirect("/portal");
  }
  if (auth.role === "platform_super_admin") {
    redirect("/platform");
  }

  return <DashboardLayoutShell auth={auth}>{children}</DashboardLayoutShell>;
}
