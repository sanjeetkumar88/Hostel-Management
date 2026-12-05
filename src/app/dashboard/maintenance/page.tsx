import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import {
  CreateTicketForm,
  TicketStatusSelect,
} from "@/features/maintenance/components/maintenance-controls";
import { maintenanceService } from "@/modules/maintenance";
import { propertyService } from "@/modules/properties";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";
import { formatDateIN } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  let auth;
  try {
    auth = await requireAuth("tickets:read");
  } catch {
    redirect("/login");
  }

  const [{ items }, propsResult] = await Promise.all([
    maintenanceService.listTickets(auth, { page: 1, limit: 50 }),
    propertyService.listProperties(auth, { page: 1, limit: 100, includeArchived: false }),
  ]);

  const canCreate = hasPermission(auth.role, "tickets:create");
  const canManage = hasPermission(auth.role, "tickets:manage");

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/maintenance"
      title="Maintenance & Complaints"
      subtitle="Track repair requests, emergency escalations, and immutable resolution history."
    >
      {canCreate && (
        <Panel title="Submit Maintenance Ticket">
          <CreateTicketForm
            properties={propsResult.items.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
          />
        </Panel>
      )}

      <Panel title="Tickets Queue" description={`${items.length} ticket(s).`}>
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No maintenance tickets yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Description</th>
                  <th className="py-2 pr-4">Priority</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Created</th>
                  {canManage && <th className="py-2">Update</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{t.category}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{t.description}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge
                        variant={
                          t.priority === "emergency" || t.priority === "high"
                            ? "maintenance"
                            : "reserved"
                        }
                      >
                        {t.priority}
                      </StatusBadge>
                    </td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge
                        variant={
                          t.status === "closed" || t.status === "resolved" ? "vacant" : "cleaning"
                        }
                      >
                        {t.status.replace("_", " ")}
                      </StatusBadge>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-500">{formatDateIN(t.createdAt)}</td>
                    {canManage && (
                      <td className="py-2.5">
                        <TicketStatusSelect ticketId={t.id} currentStatus={t.status} />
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
