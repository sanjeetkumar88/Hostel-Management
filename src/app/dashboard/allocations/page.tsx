import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import {
  AllocateBedForm,
  CheckoutSettleControl,
  StayActionButtons,
  TransferBedControl,
} from "@/features/allocations/components/allocation-forms";
import { allocationService } from "@/modules/allocations";
import { bedService } from "@/modules/beds";
import { propertyService } from "@/modules/properties";
import { residentService } from "@/modules/residents";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";
import { formatINR } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function AllocationsPage({
  searchParams,
}: {
  searchParams: Promise<{ propertyId?: string }>;
}) {
  let auth;
  try {
    auth = await requireAuth("beds:read");
  } catch {
    redirect("/login");
  }

  const resolvedParams = await searchParams;
  const propsResult = await propertyService.listProperties(auth, {
    page: 1,
    limit: 50,
    includeArchived: false,
  });

  const selectedPropertyId = resolvedParams.propertyId ?? propsResult.items[0]?.id ?? "";
  const canAllocate = hasPermission(auth.role, "allocations:write");

  const [allocsResult, residentsResult, bedsResult] = selectedPropertyId
    ? await Promise.all([
        allocationService.listAllocations(auth, {
          propertyId: selectedPropertyId,
          page: 1,
          limit: 50,
        }),
        residentService.listResidents(auth, {
          propertyId: selectedPropertyId,
          page: 1,
          limit: 100,
        }),
        bedService.listBeds(auth, selectedPropertyId, {
          page: 1,
          limit: 100,
          status: "vacant",
          isSellable: true,
        }),
      ])
    : [{ items: [] }, { items: [] }, { items: [] }];

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/allocations"
      title="Bed Allocations & Check-In"
      subtitle="Atomic bed reservations, check-ins, and stay history."
    >
      {canAllocate && selectedPropertyId && (
        <Panel
          title="Allocate or Reserve Bed"
          description="Protected by PostgreSQL row-level locking and GiST overlap constraints."
        >
          <AllocateBedForm
            propertyId={selectedPropertyId}
            residents={residentsResult.items.map((r) => ({
              id: r.id,
              fullName: r.fullName,
              phone: r.phone,
            }))}
            vacantBeds={bedsResult.items.map((b) => ({
              id: b.id,
              bedCode: b.bedCode,
              monthlyRate: b.monthlyRate,
            }))}
          />
        </Panel>
      )}

      <Panel title="Allocations & Stays" description={`${allocsResult.items.length} record(s).`}>
        {allocsResult.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No allocations yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Resident</th>
                  <th className="py-2.5 pr-4">Bed</th>
                  <th className="py-2.5 pr-4">Start Date</th>
                  <th className="py-2.5 pr-4">Rate</th>
                  <th className="py-2.5 pr-4">Stay Status</th>
                  {canAllocate && <th className="py-2.5">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allocsResult.items.map((row) => (
                  <tr key={row.allocationId}>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {row.residentName}
                      <span className="block text-xs text-slate-500">{row.residentPhone}</span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-800">
                      {row.bedCode}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{row.startDate}</td>
                    <td className="py-3 pr-4 text-slate-700">{formatINR(row.agreedMonthlyRate)}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge
                        variant={
                          row.allocationStatus === "closed" || row.allocationStatus === "cancelled"
                            ? "neutral"
                            : row.stayStatus === "checked_in"
                              ? "occupied"
                              : row.stayStatus === "reserved"
                                ? "reserved"
                                : "neutral"
                        }
                      >
                        {row.allocationStatus === "closed"
                          ? row.stayStatus === "checked_out"
                            ? "Checked Out"
                            : "Closed (Transferred)"
                          : row.allocationStatus === "cancelled"
                            ? "Cancelled"
                            : row.stayStatus.replace("_", " ")}
                      </StatusBadge>
                    </td>
                    {canAllocate && (
                      <td className="py-3">
                        <StayActionButtons stayId={row.stayId} stayStatus={row.stayStatus} />
                        <TransferBedControl
                          allocationId={row.allocationId}
                          allocationStatus={row.allocationStatus}
                          vacantBeds={bedsResult.items.map((b) => ({
                            id: b.id,
                            bedCode: b.bedCode,
                          }))}
                        />
                        {hasPermission(auth.role, "settlements:write") && (
                          <CheckoutSettleControl
                            stayId={row.stayId}
                            residentName={row.residentName}
                            allocationStatus={row.allocationStatus}
                            stayStatus={row.stayStatus}
                          />
                        )}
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
