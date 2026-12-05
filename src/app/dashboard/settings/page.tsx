import { redirect } from "next/navigation";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import { OrganizationSettingsForm } from "@/features/organizations/components/org-settings-form";
import { organizationService } from "@/modules/organizations";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  let auth;
  try {
    auth = await requireAuth("org:read");
  } catch {
    redirect("/login");
  }

  const org = await organizationService.getCurrent(auth);
  const canEdit = hasPermission(auth.role, "org:write");

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/settings"
      title="Organization Settings"
      subtitle="Configure organization name, accommodation mode, and timezone."
    >
      <Panel title="General Configuration" description={`Organization ID: ${org.id}`}>
        <OrganizationSettingsForm
          initialName={org.name}
          initialMode={org.mode}
          initialTimezone={org.timezone}
          canEdit={canEdit}
        />
      </Panel>
    </DashboardShell>
  );
}
