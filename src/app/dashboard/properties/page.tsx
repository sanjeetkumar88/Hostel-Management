import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import { CreatePropertyForm } from "@/features/properties/components/property-forms";
import { propertyService } from "@/modules/properties";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";
import { formatDateIN } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function PropertiesPage() {
  let auth;
  try {
    auth = await requireAuth("properties:read");
  } catch {
    redirect("/login");
  }

  const { items } = await propertyService.listProperties(auth, {
    page: 1,
    limit: 50,
    includeArchived: false,
  });

  const canWrite = hasPermission(auth.role, "properties:write");

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/properties"
      title="Properties & Hierarchy"
      subtitle="Configure properties, buildings, blocks, floors, and notice policies."
    >
      {canWrite && (
        <Panel title="Add New Property" description="Each property has a unique code within your organization.">
          <CreatePropertyForm />
        </Panel>
      )}

      <Panel title="Active Properties" description={`${items.length} property record(s) found.`}>
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No active properties yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Code</th>
                  <th className="py-2.5 pr-4">Notice Period</th>
                  <th className="py-2.5 pr-4">Created</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((prop) => (
                  <tr key={prop.id}>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      <Link
                        href={`/dashboard/occupancy?propertyId=${prop.id}`}
                        className="text-indigo-600 hover:underline"
                      >
                        {prop.name}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-700">{prop.code}</td>
                    <td className="py-3 pr-4 text-slate-600">{prop.noticePeriodDays} days</td>
                    <td className="py-3 pr-4 text-slate-500">{formatDateIN(prop.createdAt)}</td>
                    <td className="py-3">
                      <StatusBadge variant="vacant">Active</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </DashboardShell>
  );
}
