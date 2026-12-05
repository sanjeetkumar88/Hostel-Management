import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError } from "@/shared/errors/app-error";
import { ImportService } from "../services/import.service";
import type { ImportRepository } from "../repositories/import.repository";

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

const scopedCtx: AuthContext = {
  tokenId: "tok-1",
  userId: "admin-1",
  organizationId: "org-1",
  role: "hostel_admin",
  propertyScopeType: "selected",
  propertyIds: ["prop-1"],
};

describe("ImportService (Staging & Opening Balances)", () => {
  let mockRepo: Partial<ImportRepository>;
  let service: ImportService;

  beforeEach(() => {
    mockRepo = {
      createDryRunBatchTx: vi.fn().mockImplementation(async (input) => ({
        id: "batch-1",
        ...input,
        status: "dry_run",
        committedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      getBatchWithRows: vi.fn(),
      commitBatchTx: vi.fn(),
    };
    service = new ImportService(mockRepo as ImportRepository);
  });

  it("isolates invalid rows in staging and sums opening balances for valid rows", async () => {
    const csv = [
      "fullName,phone,email,bedCode,startDate,monthlyRate,openingBalance,emergencyContactName,emergencyContactPhone",
      "Aarav Mehta,9876543210,aarav@example.com,101-A,2026-12-01,8500.00,2500.50,Suresh,9876543211",
      "Bad Row,123,bad-email,,invalid-date,abc,-10,,",
    ].join("\n");

    const result = await service.dryRunCsv(scopedCtx, {
      propertyId: "prop-1",
      fileName: "pilot.csv",
      csvContent: csv,
    });

    expect(result.batch.totalRows).toBe(2);
    expect(result.batch.validRows).toBe(1);
    expect(result.batch.errorRows).toBe(1);
    expect(result.batch.totalOpeningBalance).toBe("2500.50");
    expect(result.rows[0]?.validationStatus).toBe("valid");
    expect(result.rows[0]?.stayStatus).toBe("active");
    expect(result.rows[1]?.validationStatus).toBe("invalid");
  });

  it("supports historical checked_out stays with endDate and rejects endDate before startDate", async () => {
    const csv = [
      "fullName,phone,email,bedCode,startDate,endDate,stayStatus,monthlyRate,openingBalance,emergencyContactName,emergencyContactPhone",
      "Rohan Verma,9876500001,rohan@example.com,101-A,2025-06-01,2026-05-31,,8000.00,0.00,Anil Verma,9876500002",
      "Invalid Dates,9876500003,,101-B,2026-06-01,2026-05-01,checked_out,8000.00,0.00,Anil,9876500004",
    ].join("\n");

    const result = await service.dryRunCsv(scopedCtx, {
      propertyId: "prop-1",
      fileName: "historical.csv",
      csvContent: csv,
    });

    expect(result.batch.validRows).toBe(1);
    expect(result.batch.errorRows).toBe(1);
    expect(result.rows[0]?.stayStatus).toBe("checked_out");
    expect(result.rows[0]?.endDate).toBe("2026-05-31");
    expect(result.rows[1]?.validationStatus).toBe("invalid");
  });

  it("denies dry-run import into an unauthorized property", async () => {
    await expect(
      service.dryRunCsv(scopedCtx, {
        propertyId: "prop-99",
        fileName: "pilot.csv",
        csvContent: "fullName,phone\nA,9876543210",
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });
});
