import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/card";
import { DashboardShell } from "@/components/ui/dashboard-shell";
import {
  BulkImportUploadForm,
  CommitImportButton,
  RoomInventoryImportForm,
} from "@/features/imports/components/import-forms";
import { importService } from "@/modules/imports";
import { propertyService } from "@/modules/properties";
import { requireAuth } from "@/shared/auth/session-context";
import { formatDateIN, formatINR } from "@/shared/utils/format";

export const dynamic = "force-dynamic";

export default async function ImportsPage({
  searchParams,
}: {
  searchParams: Promise<{ batchId?: string }>;
}) {
  let auth;
  try {
    auth = await requireAuth("residents:write");
  } catch {
    redirect("/login");
  }

  const resolvedParams = await searchParams;
  const [batchesResult, propsResult] = await Promise.all([
    importService.listBatches(auth),
    propertyService.listProperties(auth, { page: 1, limit: 100, includeArchived: false }),
  ]);

  const activeBatchDetail = resolvedParams.batchId
    ? await importService.getBatch(auth, resolvedParams.batchId).catch(() => null)
    : null;

  return (
    <DashboardShell
      auth={auth}
      activePath="/dashboard/imports"
      title="Bulk CSV Migration & Opening Balances"
      subtitle="Dry-run validation writes to PostgreSQL staging tables before committing live records."
    >
      <Panel
        title="Stage Resident CSV Migration (Dry Run)"
        description="Invalid rows are isolated in staging; opening balances post with batch provenance on commit."
      >
        <BulkImportUploadForm
          properties={propsResult.items.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
        />
      </Panel>

      <Panel
        title="Bulk Room & Bed Inventory CSV Import"
        description="Auto-creates buildings, blocks, floors, room types, rooms, and vacant beds in one transaction."
      >
        <RoomInventoryImportForm
          properties={propsResult.items.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
        />
      </Panel>

      {activeBatchDetail && (
        <Panel
          title={`Staging Preview: ${activeBatchDetail.batch.fileName}`}
          description={`Total: ${activeBatchDetail.batch.totalRows} · Valid: ${activeBatchDetail.batch.validRows} · Errors: ${activeBatchDetail.batch.errorRows} · Opening Balance Total: ${formatINR(activeBatchDetail.batch.totalOpeningBalance)}`}
          actions={
            activeBatchDetail.batch.status === "dry_run" && activeBatchDetail.batch.validRows > 0 ? (
              <CommitImportButton batchId={activeBatchDetail.batch.id} />
            ) : (
              <StatusBadge variant="vacant">Committed</StatusBadge>
            )
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 uppercase text-slate-500">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3">Bed</th>
                  <th className="py-2 pr-3">Stay</th>
                  <th className="py-2 pr-3">Dates</th>
                  <th className="py-2 pr-3">Opening Bal</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Validation Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeBatchDetail.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 font-mono">{r.rowNumber}</td>
                    <td className="py-2 pr-3">{r.fullName ?? "—"}</td>
                    <td className="py-2 pr-3">{r.phone ?? "—"}</td>
                    <td className="py-2 pr-3 font-mono">{r.bedCode ?? "—"}</td>
                    <td className="py-2 pr-3">
                      <StatusBadge variant={r.stayStatus === "checked_out" ? "neutral" : "occupied"}>
                        {r.stayStatus}
                      </StatusBadge>
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      {r.startDate ?? "—"}
                      {r.endDate ? ` → ${r.endDate}` : ""}
                    </td>
                    <td className="py-2 pr-3">{formatINR(r.openingBalance)}</td>
                    <td className="py-2 pr-3">
                      <StatusBadge variant={r.validationStatus === "valid" ? "vacant" : "maintenance"}>
                        {r.validationStatus}
                      </StatusBadge>
                    </td>
                    <td className="py-2 text-rose-700">{r.errorMessage ?? "Ready"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Panel title="Import Batches" description={`${batchesResult.items.length} batch(es) staged.`}>
        {batchesResult.items.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">No import batches yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">File</th>
                  <th className="py-2 pr-4">Valid / Total</th>
                  <th className="py-2 pr-4">Opening Balance</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Created</th>
                  <th className="py-2">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batchesResult.items.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{b.fileName}</td>
                    <td className="py-2.5 pr-4 text-slate-600">
                      {b.validRows} / {b.totalRows}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">{formatINR(b.totalOpeningBalance)}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge variant={b.status === "committed" ? "vacant" : "reserved"}>
                        {b.status}
                      </StatusBadge>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-500">{formatDateIN(b.createdAt)}</td>
                    <td className="py-2.5">
                      <Link
                        href={`/dashboard/imports?batchId=${b.id}`}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        View Staging →
                      </Link>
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
