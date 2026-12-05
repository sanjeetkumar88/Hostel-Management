import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import {
  bedAllocations,
  beds,
  importBatches,
  importStagingRows,
  ledgerEntries,
  residents,
  stays,
} from "@/infrastructure/database/schema";
import { BusinessRuleError, ConflictError, NotFoundError } from "@/shared/errors/app-error";

export interface StagedRowInput {
  rowNumber: number;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  bedCode: string | null;
  startDate: string | null;
  endDate: string | null;
  stayStatus: "active" | "checked_out";
  monthlyRate: string | null;
  openingBalance: string;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  validationStatus: "valid" | "invalid";
  errorMessage: string | null;
  rawPayload: Record<string, unknown>;
}

export class ImportRepository {
  async getPropertyBedsMap(organizationId: string, propertyId: string) {
    const db = getDb();
    const rows = await db
      .select({
        bedCode: beds.bedCode,
        status: beds.status,
        isSellable: beds.isSellable,
      })
      .from(beds)
      .where(and(eq(beds.organizationId, organizationId), eq(beds.propertyId, propertyId)));
    return new Map(rows.map((r) => [r.bedCode, r]));
  }

  async listBatches(input: {
    organizationId: string;
    propertyScopeType: "all" | "selected";
    authorizedPropertyIds: string[];
    propertyId?: string;
    page: number;
    limit: number;
  }) {
    const db = getDb();
    const conditions = [eq(importBatches.organizationId, input.organizationId)];

    if (input.propertyId) {
      conditions.push(eq(importBatches.propertyId, input.propertyId));
    } else if (input.propertyScopeType === "selected") {
      if (input.authorizedPropertyIds.length === 0) return { items: [], total: 0 };
      conditions.push(inArray(importBatches.propertyId, input.authorizedPropertyIds));
    }

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(importBatches)
        .where(where)
        .orderBy(desc(importBatches.createdAt))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(importBatches)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async createDryRunBatchTx(input: {
    organizationId: string;
    propertyId: string;
    uploadedBy: string;
    fileName: string;
    fileHash: string;
    totalRows: number;
    validRows: number;
    errorRows: number;
    totalOpeningBalance: string;
    rows: StagedRowInput[];
  }) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [batch] = await tx
        .insert(importBatches)
        .values({
          organizationId: input.organizationId,
          propertyId: input.propertyId,
          uploadedBy: input.uploadedBy,
          fileName: input.fileName,
          fileHash: input.fileHash,
          status: "dry_run",
          totalRows: input.totalRows,
          validRows: input.validRows,
          errorRows: input.errorRows,
          totalOpeningBalance: input.totalOpeningBalance,
        })
        .returning();

      if (!batch) throw new Error("Failed to create import batch");

      if (input.rows.length > 0) {
        await tx.insert(importStagingRows).values(
          input.rows.map((r) => ({
            organizationId: input.organizationId,
            batchId: batch.id,
            ...r,
          })),
        );
      }

      return batch;
    });
  }

  async getBatchWithRows(organizationId: string, batchId: string) {
    const db = getDb();
    const [batch] = await db
      .select()
      .from(importBatches)
      .where(and(eq(importBatches.organizationId, organizationId), eq(importBatches.id, batchId)))
      .limit(1);

    if (!batch) return null;

    const rows = await db
      .select()
      .from(importStagingRows)
      .where(and(eq(importStagingRows.organizationId, organizationId), eq(importStagingRows.batchId, batchId)))
      .orderBy(asc(importStagingRows.rowNumber));

    return { batch, rows };
  }

  async commitBatchTx(organizationId: string, batchId: string, actorId: string) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const lockedBatches = await tx
        .select()
        .from(importBatches)
        .where(and(eq(importBatches.organizationId, organizationId), eq(importBatches.id, batchId)))
        .for("update");

      const batch = lockedBatches[0];
      if (!batch) throw new NotFoundError("Import batch not found");
      if (batch.status === "committed") {
        return { batch, committedCount: 0, alreadyCommitted: true };
      }

      const validRows = await tx
        .select()
        .from(importStagingRows)
        .where(
          and(
            eq(importStagingRows.organizationId, organizationId),
            eq(importStagingRows.batchId, batchId),
            eq(importStagingRows.validationStatus, "valid"),
          ),
        )
        .orderBy(asc(importStagingRows.rowNumber));

      if (validRows.length === 0) {
        throw new BusinessRuleError("No valid staged rows available to commit");
      }

      let committedCount = 0;

      for (const row of validRows) {
        if (!row.fullName || !row.phone || !row.bedCode || !row.startDate || !row.monthlyRate) {
          continue;
        }

        const existingResidents = await tx
          .select()
          .from(residents)
          .where(
            and(
              eq(residents.organizationId, organizationId),
              eq(residents.propertyId, batch.propertyId),
              eq(residents.phone, row.phone),
            ),
          )
          .limit(1);

        let residentId = existingResidents[0]?.id;
        if (!residentId) {
          const [createdRes] = await tx
            .insert(residents)
            .values({
              organizationId,
              propertyId: batch.propertyId,
              fullName: row.fullName,
              phone: row.phone,
              email: row.email,
              emergencyContactName: row.emergencyContactName ?? "Emergency Contact",
              emergencyContactPhone: row.emergencyContactPhone ?? row.phone,
            })
            .returning({ id: residents.id });
          residentId = createdRes!.id;
        }

        const lockedBeds = await tx
          .select()
          .from(beds)
          .where(
            and(
              eq(beds.organizationId, organizationId),
              eq(beds.propertyId, batch.propertyId),
              eq(beds.bedCode, row.bedCode),
            ),
          )
          .for("update");

        const bed = lockedBeds[0];
        if (!bed) {
          throw new BusinessRuleError(`Row ${row.rowNumber}: Bed code '${row.bedCode}' not found`);
        }

        const isHistorical = row.stayStatus === "checked_out";

        if (!isHistorical && (bed.status !== "vacant" || !bed.isSellable)) {
          throw new ConflictError(
            "BED_NOT_AVAILABLE",
            `Row ${row.rowNumber}: Bed '${row.bedCode}' is not vacant/sellable`,
          );
        }

        const [stay] = await tx
          .insert(stays)
          .values({
            organizationId,
            propertyId: batch.propertyId,
            residentId,
            status: isHistorical ? "checked_out" : "checked_in",
            checkInDate: row.startDate,
            actualExitDate: isHistorical ? (row.endDate ?? row.startDate) : null,
            keysIssued: !isHistorical,
            rulesAcknowledged: true,
          })
          .returning({ id: stays.id });

        await tx.insert(bedAllocations).values({
          organizationId,
          propertyId: batch.propertyId,
          stayId: stay!.id,
          bedId: bed.id,
          status: isHistorical ? "closed" : "active",
          startDate: row.startDate,
          endDate: isHistorical ? (row.endDate ?? row.startDate) : null,
          agreedMonthlyRate: row.monthlyRate,
        });

        if (!isHistorical) {
          await tx
            .update(beds)
            .set({ status: "occupied", isSellable: false, updatedAt: new Date() })
            .where(eq(beds.id, bed.id));
        }

        if (Number(row.openingBalance) > 0) {
          await tx.insert(ledgerEntries).values({
            organizationId,
            propertyId: batch.propertyId,
            stayId: stay!.id,
            accountType: "receivable",
            entryType: "opening_balance",
            amount: row.openingBalance,
            referenceType: "import_batch",
            referenceId: batch.id,
            description: `Opening balance migrated from ${batch.fileName} (row ${row.rowNumber})`,
            createdBy: actorId,
          });
        }

        committedCount++;
      }

      const [updatedBatch] = await tx
        .update(importBatches)
        .set({ status: "committed", committedAt: new Date(), updatedAt: new Date() })
        .where(eq(importBatches.id, batch.id))
        .returning();

      return { batch: updatedBatch!, committedCount, alreadyCommitted: false };
    });
  }
}
