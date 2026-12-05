import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel, StatCard } from "@/components/ui/card";
import { LogoutButton } from "@/components/ui/logout-button";
import { portalService } from "@/modules/portal";
import { requireAuth } from "@/shared/auth/session-context";
import { formatDateIN, formatINR } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function ResidentPortalPage() {
  let auth;
  try {
    auth = await requireAuth();
  } catch {
    redirect("/login");
  }

  const data = await portalService.getResidentSummary(auth);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Resident Portal</h1>
            <p className="text-xs text-slate-500">
              {data.resident ? data.resident.fullName : "Your personal stay & ledger"}
            </p>
          </div>
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
        {!data.resident ? (
          <Panel title="No Linked Stay Found">
            <p className="text-sm text-slate-600">
              Your account is not linked to an active resident profile yet. Please contact your hostel
              administrator.
            </p>
          </Panel>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                title="Assigned Bed"
                value={data.assignedBed?.bedCode ?? "Unassigned"}
                subtitle={
                  data.assignedBed ? `${formatINR(data.assignedBed.monthlyRate)}/mo` : undefined
                }
                accent="indigo"
              />
              <StatCard
                title="Net Receivable Due"
                value={formatINR(data.ledgerSummary?.netReceivableDue ?? "0.00")}
                accent="rose"
              />
              <StatCard
                title="Security Deposit Held"
                value={formatINR(data.ledgerSummary?.depositHeld ?? "0.00")}
                accent="emerald"
              />
            </div>

            <Panel title="My Invoices">
              {data.invoices.length === 0 ? (
                <p className="text-sm text-slate-500">No invoices issued yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.invoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm"
                    >
                      <div>
                        <p className="font-mono text-xs font-semibold">{inv.invoiceNumber}</p>
                        <p className="text-xs text-slate-500">Due: {inv.dueDate}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{formatINR(inv.totalAmount)}</p>
                        <StatusBadge variant={inv.status === "paid" ? "vacant" : "reserved"}>
                          {inv.status}
                        </StatusBadge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Recent Announcements">
              {data.announcements.length === 0 ? (
                <p className="text-sm text-slate-500">No notices.</p>
              ) : (
                <div className="space-y-2">
                  {data.announcements.map((a) => (
                    <div key={a.id} className="rounded-lg border border-slate-200 p-3">
                      <p className="text-sm font-semibold">{a.title}</p>
                      <p className="mt-1 text-xs text-slate-600">{a.message}</p>
                      <p className="mt-1 text-[11px] text-slate-400">{formatDateIN(a.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </>
        )}
      </main>
    </div>
  );
}
