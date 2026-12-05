import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel, StatCard } from "@/components/ui/card";
import { LogoutButton } from "@/components/ui/logout-button";
import {
  OrgStatusPlanControl,
  ProvisionOrganizationForm,
} from "@/features/platform/components/platform-controls";
import { platformService } from "@/modules/platform";
import { requirePlatformAdmin } from "@/shared/auth/session-context";
import { formatDateIN } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function PlatformSuperAdminPage() {
  try {
    await requirePlatformAdmin();
  } catch {
    redirect("/login");
  }

  const orgs = await platformService.listOrganizations();
  const totalProperties = orgs.reduce((acc, o) => acc + o.propertyCount, 0);
  const totalBeds = orgs.reduce((acc, o) => acc + o.bedCount, 0);
  const activeOrgs = orgs.filter((o) => o.status === "active").length;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div>
            <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold uppercase text-indigo-700">
              Platform Super Admin
            </span>
            <h1 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
              HostelOS Platform Control Plane
            </h1>
            <p className="text-xs text-slate-500">
              Platform metadata & organization provisioning only (tenant resident/finance data is isolated).
            </p>
          </div>
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Organizations" value={orgs.length} accent="indigo" />
          <StatCard title="Active Organizations" value={activeOrgs} accent="emerald" />
          <StatCard title="Total Properties" value={totalProperties} />
          <StatCard title="Total Provisioned Beds" value={totalBeds} accent="amber" />
        </div>

        <Panel
          title="Provision New PG / Hostel Organization & Owner"
          description="Creates organization, owner account, owner membership, and subscription plan atomically."
        >
          <ProvisionOrganizationForm />
        </Panel>

        <Panel
          title="Organizations Directory"
          description={`${orgs.length} organization(s) on platform.`}
        >
          {orgs.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No organizations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Organization</th>
                    <th className="py-2.5 pr-4">Mode</th>
                    <th className="py-2.5 pr-4">Usage (Props / Beds)</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Created</th>
                    <th className="py-2.5">Plan & Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orgs.map((org) => (
                    <tr key={org.id}>
                      <td className="py-3 pr-4 font-medium text-slate-900">{org.name}</td>
                      <td className="py-3 pr-4 text-xs uppercase text-slate-600">
                        {org.mode.replace("_", " ")}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-700">
                        {org.propertyCount} / {org.propertyLimit} props · {org.bedCount} /{" "}
                        {org.bedLimit} beds
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge
                          variant={
                            org.status === "active"
                              ? "vacant"
                              : org.status === "grace_period"
                                ? "reserved"
                                : "maintenance"
                          }
                        >
                          {org.status.replace("_", " ")}
                        </StatusBadge>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">
                        {formatDateIN(org.createdAt)}
                      </td>
                      <td className="py-3">
                        <OrgStatusPlanControl
                          orgId={org.id}
                          currentStatus={org.status}
                          currentPlan={org.planCode}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </main>
    </div>
  );
}
