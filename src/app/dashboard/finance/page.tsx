import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel, StatCard } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import { ResidentLedgerStatement } from "@/features/finance/components/resident-statement";
import {
  ApprovePaymentButton,
  CollectOfflinePaymentForm,
  CollectOnlineRazorpayForm,
  PrintDocumentButton,
  ReconcilePaymentButton,
  RecordExpenseForm,
  RunBillingCycleForm,
} from "@/features/finance/components/finance-controls";
import { allocationService } from "@/modules/allocations";
import { billingService } from "@/modules/billing";
import { expenseService } from "@/modules/expenses";
import { paymentService } from "@/modules/payments";
import { propertyService } from "@/modules/properties";
import { hasPermission } from "@/shared/auth/permissions";
import { requireAuth } from "@/shared/auth/session-context";
import { formatINR } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ propertyId?: string }>;
}) {
  let auth;
  try {
    auth = await requireAuth("billing:read");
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

  const [invoicesRes, paymentsRes, expensesRes, allocsRes] = await Promise.all([
    billingService.listInvoices(auth, { propertyId: selectedPropertyId || undefined, page: 1, limit: 25 }),
    paymentService.listPayments(auth, { propertyId: selectedPropertyId || undefined, page: 1, limit: 25 }),
    expenseService.listExpenses(auth, { propertyId: selectedPropertyId || undefined, page: 1, limit: 25 }),
    allocationService.listAllocations(auth, { propertyId: selectedPropertyId || undefined, page: 1, limit: 100 }),
  ]);

  const canRunBilling = hasPermission(auth.role, "billing:write");
  const canRecordPay = hasPermission(auth.role, "payments:record");
  const canApprovePay = hasPermission(auth.role, "payments:reconcile");
  const canWriteExpense = hasPermission(auth.role, "expenses:write");

  const activeStays = allocsRes.items
    .filter((a) => a.allocationStatus === "active")
    .map((a) => ({ stayId: a.stayId, residentName: a.residentName, bedCode: a.bedCode }));

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/finance"
      title="Finance, Billing & Ledger"
      subtitle="Cash vs. accrual views with security deposit liability strictly separated from revenue."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Cash Collections"
          value={formatINR(expensesRes.summary.cashCollections)}
          subtitle={`Accrual billed: ${formatINR(expensesRes.summary.accrualRevenue)}`}
          accent="emerald"
        />
        <StatCard
          title="Overdue / Unpaid Dues"
          value={formatINR(expensesRes.summary.overdueOrUnpaidDues)}
          accent="rose"
        />
        <StatCard
          title="Deposit Liability Held"
          value={formatINR(expensesRes.summary.depositLiabilityHeld)}
          subtitle="Excluded from revenue"
          accent="amber"
        />
        <StatCard
          title="Net Operating Cashflow"
          value={formatINR(expensesRes.summary.netOperatingCashflow)}
          subtitle={`Expenses: ${formatINR(expensesRes.summary.totalExpenses)}`}
          accent="indigo"
        />
      </div>

      {canRunBilling && selectedPropertyId && (
        <Panel
          title="Run Recurring Billing Cycle"
          description="Idempotent per stay and cycle; rerunning never creates duplicate invoices."
        >
          <RunBillingCycleForm propertyId={selectedPropertyId} />
        </Panel>
      )}

      {canRecordPay && (
        <Panel
          title="Collect Cash / Offline Payment"
          description="Authorized staff (Owner, Accountant, Hostel Admin, Warden) can record cash, offline UPI, or bank transfers."
        >
          <CollectOfflinePaymentForm stays={activeStays} />
        </Panel>
      )}

      {canRecordPay && activeStays.length > 0 && (
        <Panel
          title="Collect Online Payment (Razorpay)"
          description="Creates a live Razorpay order and opens Razorpay Checkout for UPI, Card, or NetBanking."
        >
          <CollectOnlineRazorpayForm stays={activeStays} />
        </Panel>
      )}

      {activeStays.length > 0 && (
        <Panel
          title="Resident Ledger Statement"
          description="Running balance across rent charges, payments, security deposits, and deductions."
        >
          <ResidentLedgerStatement stays={activeStays} />
        </Panel>
      )}

      <Panel
        title="Invoices"
        description={`${invoicesRes.total} invoice(s).`}
        actions={
          <a
            href={`/api/v1/reports/finance/export${selectedPropertyId ? `?propertyId=${selectedPropertyId}` : ""}`}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Export CSV
          </a>
        }
      >
        {invoicesRes.items.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">No invoices generated yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Invoice #</th>
                  <th className="py-2 pr-4">Resident</th>
                  <th className="py-2 pr-4">Cycle</th>
                  <th className="py-2 pr-4">Total</th>
                  <th className="py-2 pr-4">Paid</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoicesRes.items.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs font-semibold">{inv.invoiceNumber}</td>
                    <td className="py-2.5 pr-4">{inv.residentName}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{inv.billingCycle}</td>
                    <td className="py-2.5 pr-4 font-medium">{formatINR(inv.totalAmount)}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{formatINR(inv.paidAmount)}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge
                        variant={
                          inv.status === "paid"
                            ? "vacant"
                            : inv.status === "partially_paid"
                              ? "reserved"
                              : "maintenance"
                        }
                      >
                        {inv.status.replace("_", " ")}
                      </StatusBadge>
                    </td>
                    <td className="py-2.5">
                      <PrintDocumentButton
                        title="RENT INVOICE"
                        docNumber={inv.invoiceNumber}
                        residentName={inv.residentName}
                        rows={[
                          { label: "Billing Cycle", value: inv.billingCycle },
                          { label: "Total Amount", value: formatINR(inv.totalAmount) },
                          { label: "Paid Amount", value: formatINR(inv.paidAmount) },
                          { label: "Status", value: inv.status.replace("_", " ").toUpperCase() },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Payments & Reconciliation Queue" description={`${paymentsRes.total} payment(s).`}>
        {paymentsRes.items.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">No payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Resident</th>
                  <th className="py-2 pr-4">Mode</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Receipt</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paymentsRes.items.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4">{p.residentName}</td>
                    <td className="py-2.5 pr-4 text-xs uppercase text-slate-600">{p.mode}</td>
                    <td className="py-2.5 pr-4 font-medium">{formatINR(p.amount)}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{p.receiptNumber ?? "—"}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge variant={p.status === "captured" ? "vacant" : "reserved"}>
                        {p.status.replace("_", " ")}
                      </StatusBadge>
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {p.receiptNumber && (
                          <PrintDocumentButton
                            title="PAYMENT RECEIPT"
                            docNumber={p.receiptNumber}
                            residentName={p.residentName}
                            rows={[
                              { label: "Payment Mode", value: p.mode.toUpperCase() },
                              { label: "Amount Paid", value: formatINR(p.amount) },
                              { label: "Status", value: p.status.replace("_", " ").toUpperCase() },
                            ]}
                          />
                        )}
                        {p.status === "pending" && p.mode.endsWith("_online") && (
                          <ReconcilePaymentButton paymentId={p.id} />
                        )}
                        {canApprovePay && p.status === "pending_approval" && (
                          <ApprovePaymentButton paymentId={p.id} />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Property Expenses" description={`${expensesRes.total} expense(s) recorded.`}>
        {canWriteExpense && selectedPropertyId && (
          <div className="mb-4 border-b border-slate-100 pb-4">
            <RecordExpenseForm propertyId={selectedPropertyId} />
          </div>
        )}
        {expensesRes.items.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">No expenses recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Vendor</th>
                  <th className="py-2">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expensesRes.items.map((exp) => (
                  <tr key={exp.id}>
                    <td className="py-2.5 pr-4 text-slate-600">{exp.expenseDate}</td>
                    <td className="py-2.5 pr-4 font-medium">{exp.category}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{exp.vendorName}</td>
                    <td className="py-2.5 font-medium text-rose-700">{formatINR(exp.amount)}</td>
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
