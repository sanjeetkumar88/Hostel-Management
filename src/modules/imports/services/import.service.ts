import crypto from "node:crypto";
import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, BusinessRuleError, NotFoundError } from "@/shared/errors/app-error";
import { ImportRepository, type StagedRowInput } from "../repositories/import.repository";
import {
  importRowSchema,
  parseCsvRows,
  type DryRunImportInput,
} from "../validators/import.validator";

export class ImportService {
  constructor(private readonly importRepo: ImportRepository) {}

  async listBatches(ctx: AuthContext, propertyId?: string, page = 1, limit = 20) {
    if (propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }
    return this.importRepo.listBatches({
      organizationId: ctx.organizationId,
      propertyScopeType: ctx.propertyScopeType,
      authorizedPropertyIds: ctx.propertyIds,
      propertyId,
      page,
      limit,
    });
  }

  async dryRunCsv(ctx: AuthContext, input: DryRunImportInput) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, input.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const rawRows = parseCsvRows(input.csvContent);
    if (rawRows.length === 0) {
      throw new BusinessRuleError("CSV must contain a header row and at least one data row");
    }

    const bedMap =
      typeof this.importRepo.getPropertyBedsMap === "function"
        ? await this.importRepo.getPropertyBedsMap(ctx.organizationId, input.propertyId)
        : null;

    let validRows = 0;
    let errorRows = 0;
    let totalOpeningPaise = 0;

    const stagedRows: StagedRowInput[] = rawRows.map((raw, idx) => {
      const rawEndDate = (raw.endDate ?? raw.end_date ?? "").trim();
      const rawStayStatus = (raw.stayStatus ?? raw.stay_status ?? "").trim().toLowerCase();
      const normalizedStayStatus = rawStayStatus || (rawEndDate ? "checked_out" : "active");

      const parsed = importRowSchema.safeParse({
        fullName: raw.fullName ?? raw.full_name ?? "",
        phone: raw.phone ?? "",
        email: raw.email ?? "",
        bedCode: raw.bedCode ?? raw.bed_code ?? "",
        startDate: raw.startDate ?? raw.start_date ?? "",
        endDate: rawEndDate,
        stayStatus: normalizedStayStatus,
        monthlyRate: raw.monthlyRate ?? raw.monthly_rate ?? "",
        openingBalance: raw.openingBalance ?? raw.opening_balance ?? "0.00",
        emergencyContactName: raw.emergencyContactName ?? raw.emergency_contact_name ?? "",
        emergencyContactPhone: raw.emergencyContactPhone ?? raw.emergency_contact_phone ?? "",
      });

      if (parsed.success) {
        let bedValidationError: string | null = null;
        if (bedMap) {
          const bed = bedMap.get(parsed.data.bedCode);
          if (!bed) {
            bedValidationError = `Bed code '${parsed.data.bedCode}' not found in property`;
          } else if (
            parsed.data.stayStatus === "active" &&
            (bed.status !== "vacant" || !bed.isSellable)
          ) {
            bedValidationError = `Bed '${parsed.data.bedCode}' is ${bed.status} (use stayStatus=checked_out for historical stays)`;
          }
        }

        if (!bedValidationError) {
          validRows++;
          totalOpeningPaise += Math.round(Number(parsed.data.openingBalance) * 100);
          return {
            rowNumber: idx + 1,
            fullName: parsed.data.fullName,
            phone: parsed.data.phone,
            email: parsed.data.email || null,
            bedCode: parsed.data.bedCode,
            startDate: parsed.data.startDate,
            endDate: parsed.data.endDate || null,
            stayStatus: parsed.data.stayStatus,
            monthlyRate: parsed.data.monthlyRate,
            openingBalance: parsed.data.openingBalance,
            emergencyContactName: parsed.data.emergencyContactName,
            emergencyContactPhone: parsed.data.emergencyContactPhone,
            validationStatus: "valid",
            errorMessage: null,
            rawPayload: raw,
          };
        }

        errorRows++;
        return {
          rowNumber: idx + 1,
          fullName: parsed.data.fullName,
          phone: parsed.data.phone,
          email: parsed.data.email || null,
          bedCode: parsed.data.bedCode,
          startDate: parsed.data.startDate,
          endDate: parsed.data.endDate || null,
          stayStatus: parsed.data.stayStatus,
          monthlyRate: parsed.data.monthlyRate,
          openingBalance: parsed.data.openingBalance,
          emergencyContactName: parsed.data.emergencyContactName,
          emergencyContactPhone: parsed.data.emergencyContactPhone,
          validationStatus: "invalid",
          errorMessage: bedValidationError,
          rawPayload: raw,
        };
      }

      errorRows++;
      const errorMsg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      return {
        rowNumber: idx + 1,
        fullName: (raw.fullName ?? raw.full_name ?? null) || null,
        phone: (raw.phone ?? null) || null,
        email: (raw.email ?? null) || null,
        bedCode: (raw.bedCode ?? raw.bed_code ?? null) || null,
        startDate: null,
        endDate: null,
        stayStatus: "active",
        monthlyRate: null,
        openingBalance: "0.00",
        emergencyContactName: null,
        emergencyContactPhone: null,
        validationStatus: "invalid",
        errorMessage: errorMsg,
        rawPayload: raw,
      };
    });

    const fileHash = crypto.createHash("sha256").update(input.csvContent).digest("hex");
    const totalOpeningBalance = (totalOpeningPaise / 100).toFixed(2);

    const batch = await this.importRepo.createDryRunBatchTx({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      uploadedBy: ctx.userId,
      fileName: input.fileName,
      fileHash,
      totalRows: rawRows.length,
      validRows,
      errorRows,
      totalOpeningBalance,
      rows: stagedRows,
    });

    return { batch, rows: stagedRows };
  }

  async getBatch(ctx: AuthContext, batchId: string) {
    const result = await this.importRepo.getBatchWithRows(ctx.organizationId, batchId);
    if (!result) throw new NotFoundError("Import batch not found");
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, result.batch.propertyId)) {
      throw new AuthorizationError("You do not have access to this import batch");
    }
    return result;
  }

  async commitBatch(ctx: AuthContext, batchId: string) {
    const existing = await this.getBatch(ctx, batchId);
    const result = await this.importRepo.commitBatchTx(
      ctx.organizationId,
      existing.batch.id,
      ctx.userId,
    );

    if (!result.alreadyCommitted) {
      await auditService.record({
        organizationId: ctx.organizationId,
        propertyId: existing.batch.propertyId,
        actorId: ctx.userId,
        actorRole: ctx.role,
        action: "import.batch_committed",
        entityType: "import_batch",
        entityId: batchId,
        afterSummary: {
          committedCount: result.committedCount,
          totalOpeningBalance: existing.batch.totalOpeningBalance,
        },
      });
    }

    return result;
  }
}
