import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import { ResidentKycDocumentControl } from "@/features/residents/components/resident-forms";
import { ResidentOnboardingStepper } from "@/features/residents/components/resident-stepper";
import { getDb } from "@/infrastructure/database/connection";
import { beds } from "@/infrastructure/database/schema";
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

  const db = getDb();
  const [{ items }, propsResult, vacantBedRows] = await Promise.all([
    residentService.listResidents(auth, { page: 1, limit: 50 }),
    propertyService.listProperties(auth, { page: 1, limit: 100, includeArchived: false }),
    db
      .select({
        id: beds.id,
        propertyId: beds.propertyId,
        bedCode: beds.bedCode,
        monthlyRate: beds.monthlyRate,
      })
      .from(beds)
      .where(
        and(
          eq(beds.organizationId, auth.organizationId),
          eq(beds.status, "vacant"),
          eq(beds.isSellable, true),
        ),
      ),
  ]);

  const canWrite = hasPermission(auth.role, "residents:write");

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/residents"
      title="Residents & Guided Onboarding"
      subtitle="5-step onboarding with autosaved drafts, KYC verification, and bed assignment."
    >
      {canWrite && (
        <Panel
          title="Guided Resident Onboarding"
          description="Autosaves progress locally; retrying with the same phone resumes safely without duplicates."
        >
          <ResidentOnboardingStepper
            organizationId={auth.organizationId}
            properties={propsResult.items.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
            vacantBeds={vacantBedRows}
          />
        </Panel>
      )}

      <Panel title="Resident Directory" description={`${items.length} resident(s) loaded.`}>
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No residents onboarded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Phone</th>
                  <th className="py-2.5 pr-4">Emergency Contact</th>
                  <th className="py-2.5 pr-4">KYC Status</th>
                  <th className="py-2.5 pr-4">Onboarded</th>
                  {canWrite && <th className="py-2.5">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      {r.fullName}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{r.phone}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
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
