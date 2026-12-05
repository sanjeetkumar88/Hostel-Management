import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import {
  OnboardResidentForm,
  ResidentKycDocumentControl,
} from "@/features/residents/components/resident-forms";
import { propertyService } from "@/modules/properties";
import { residentService } from "@/modules/residents";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";
import { formatDateIN } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function ResidentsPage() {
  let auth;
  try {
    auth = await requireAuth("residents:read");
  } catch {
    redirect("/login");
  }

  const [{ items }, propsResult] = await Promise.all([
    residentService.listResidents(auth, { page: 1, limit: 50 }),
    propertyService.listProperties(auth, { page: 1, limit: 100, includeArchived: false }),
  ]);

  const canWrite = hasPermission(auth.role, "residents:write");

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/residents"
      title="Residents & Onboarding"
      subtitle="Resumable resident onboarding, emergency contacts, and KYC status."
    >
      {canWrite && (
        <Panel
          title="Onboard Resident"
          description="Retrying with the same phone in a property safely resumes onboarding without duplicates."
        >
          <OnboardResidentForm
            properties={propsResult.items.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
          />
        </Panel>
      )}

      <Panel title="Resident Directory" description={`${items.length} active resident(s).`}>
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No residents onboarded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Phone</th>
                  <th className="py-2.5 pr-4">Emergency Contact</th>
                  <th className="py-2.5 pr-4">KYC Status</th>
                  <th className="py-2.5 pr-4">Onboarded</th>
                  {canWrite && <th className="py-2.5">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-4 font-medium text-slate-900">{r.fullName}</td>
                    <td className="py-3 pr-4 text-slate-600">{r.phone}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {r.emergencyContactName} ({r.emergencyContactPhone})
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge variant={r.kycStatus === "verified" ? "vacant" : "reserved"}>
                        {r.kycStatus}
                      </StatusBadge>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500">{formatDateIN(r.createdAt)}</td>
                    {canWrite && (
                      <td className="py-3">
                        <ResidentKycDocumentControl
                          organizationId={auth.organizationId}
                          residentId={r.id}
                          residentName={r.fullName}
                        />
                      </td>
                    )}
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
