import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import { InviteStaffForm, RevokeStaffButton } from "@/features/staff/components/staff-controls";
import { propertyService } from "@/modules/properties";
import { staffService } from "@/modules/staff";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  let auth;
  try {
    auth = await requireAuth("staff:read");
  } catch {
    redirect("/login");
  }

  const [{ items }, propsResult] = await Promise.all([
    staffService.listStaff(auth, { page: 1, limit: 50 }),
    propertyService.listProperties(auth, { page: 1, limit: 100, includeArchived: false }),
  ]);
  const canWrite = hasPermission(auth.role, "staff:write");

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/staff"
      title="Staff & Task Access"
      subtitle="Individual staff accounts with role-based and property-scoped permissions."
    >
      {canWrite && (
        <Panel
          title="Invite Staff Member"
          description="Revoking access immediately invalidates all active JWT sessions."
        >
          <InviteStaffForm
            properties={propsResult.items.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
          />
        </Panel>
      )}

      <Panel title="Team Directory" description={`${items.length} staff member(s) in organization.`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5 pr-4">Name</th>
                <th className="py-2.5 pr-4">Email</th>
                <th className="py-2.5 pr-4">Role</th>
                <th className="py-2.5 pr-4">Scope</th>
                <th className="py-2.5 pr-4">Status</th>
                {canWrite && <th className="py-2.5">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((member) => (
                <tr key={member.userId}>
                  <td className="py-3 pr-4 font-medium text-slate-900">{member.fullName}</td>
                  <td className="py-3 pr-4 text-slate-600">{member.email}</td>
                  <td className="py-3 pr-4 uppercase text-xs font-semibold text-slate-700">
                    {member.role.replace("_", " ")}
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-500">
                    {member.propertyScopeType === "all"
                      ? "All Properties"
                      : `${member.propertyIds.length} Property`}
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge variant={member.revokedAt ? "maintenance" : "vacant"}>
                      {member.revokedAt ? "Revoked" : "Active"}
                    </StatusBadge>
                  </td>
                  {canWrite && (
                    <td className="py-3">
                      {!member.revokedAt && member.userId !== auth.userId && (
                        <RevokeStaffButton userId={member.userId} />
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </DashboardShell>
  );
}
