import crypto from "node:crypto";
import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, BusinessRuleError, NotFoundError } from "@/shared/errors/app-error";
import { ImportRepository, type StagedRowInput } from "../repositories/import.repository";
import {
  importRowSchema,
  inferFloorNumber,
  inventoryImportRowSchema,
  parseBedCodes,
  parseCsvRows,
  type DryRunImportInput,
  type InventoryImportInput,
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

  async dryRunInventoryCsv(ctx: AuthContext, input: InventoryImportInput) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, input.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const rawRows = parseCsvRows(input.csvContent);
    if (rawRows.length === 0) {
      throw new BusinessRuleError("CSV must contain a header row and at least one data row");
    }

    const existingBedMap =
      typeof this.importRepo.getPropertyBedsMap === "function"
        ? await this.importRepo.getPropertyBedsMap(ctx.organizationId, input.propertyId)
        : new Map<string, { bedCode: string }>();

    const seenBedsInCsv = new Set<string>();
    let validRows = 0;
    let errorRows = 0;
    let totalNewBeds = 0;

    const rows = rawRows.map((raw, idx) => {
      const buildingName = (raw.buildingName ?? raw.building_name ?? "").trim();
      const blockName = (raw.blockName ?? raw.block_name ?? "").trim();
      const floorName = (raw.floorName ?? raw.floor_name ?? "").trim();
      const floorNumber = inferFloorNumber(floorName, raw.floorNumber ?? raw.floor_number);
      const roomTypeName = (raw.roomTypeName ?? raw.room_type_name ?? "").trim();
      const baseMonthlyRate = (raw.baseMonthlyRate ?? raw.base_monthly_rate ?? raw.monthlyRate ?? raw.monthly_rate ?? "").trim();
      const roomNumber = (raw.roomNumber ?? raw.room_number ?? "").trim();
      const bedCodes = parseBedCodes(raw.bedCodes ?? raw.bed_codes ?? raw.bedCode ?? raw.bed_code ?? "");
      const rawCap = (raw.capacity ?? "").trim();
      const capacity = rawCap && /^\d+$/.test(rawCap) ? Number(rawCap) : bedCodes.length || 1;
      const monthlyRateRaw = (raw.monthlyRate ?? raw.monthly_rate ?? "").trim();

      const parsed = inventoryImportRowSchema.safeParse({
        buildingName,
        blockName,
        floorName,
        floorNumber,
        roomTypeName,
        baseMonthlyRate,
        roomNumber,
        capacity,
        bedCodes,
        monthlyRate: monthlyRateRaw || undefined,
      });

      if (!parsed.success) {
        errorRows++;
        return {
          rowNumber: idx + 1,
          buildingName,
          blockName,
          floorName,
          floorNumber,
          roomTypeName,
          baseMonthlyRate,
          roomNumber,
          capacity,
          bedCodes,
          monthlyRate: monthlyRateRaw || undefined,
          validationStatus: "invalid" as const,
          errorMessage: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        };
      }

      const dupes = parsed.data.bedCodes.filter((code) => {
        const lower = code.toLowerCase();
        if (seenBedsInCsv.has(lower)) return true;
        seenBedsInCsv.add(lower);
        return false;
      });

      if (dupes.length > 0) {
        errorRows++;
        return {
          rowNumber: idx + 1,
          ...parsed.data,
          blockName: parsed.data.blockName ?? "",
          validationStatus: "invalid" as const,
          errorMessage: `Duplicate bedCode(s) in CSV: ${dupes.join(", ")}`,
        };
      }

      const newBeds = parsed.data.bedCodes.filter((code) => !existingBedMap.has(code));
      totalNewBeds += newBeds.length;
      validRows++;

      return {
        rowNumber: idx + 1,
        ...parsed.data,
        blockName: parsed.data.blockName ?? "",
        validationStatus: "valid" as const,
        errorMessage:
          newBeds.length < parsed.data.bedCodes.length
            ? `${newBeds.length} new bed(s), ${parsed.data.bedCodes.length - newBeds.length} already exist (will skip)`
            : null,
      };
    });

    return {
      totalRows: rawRows.length,
      validRows,
      errorRows,
      totalNewBeds,
      rows,
    };
  }

  async commitInventoryCsv(ctx: AuthContext, input: InventoryImportInput) {
    const preview = await this.dryRunInventoryCsv(ctx, input);
    const validRows = preview.rows.filter((r) => r.validationStatus === "valid");
    if (validRows.length === 0) {
      throw new BusinessRuleError("No valid room/bed rows available to commit");
    }

    const summary = await this.importRepo.commitInventoryRowsTx(
      ctx.organizationId,
      input.propertyId,
      validRows,
    );

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "import.inventory_committed",
      entityType: "property",
      entityId: input.propertyId,
      afterSummary: summary,
    });

    return summary;
  }
}
