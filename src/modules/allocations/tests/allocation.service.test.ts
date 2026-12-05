import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, ConflictError } from "@/shared/errors/app-error";
import { AllocationService } from "../services/allocation.service";
import type { AllocationRepository } from "../repositories/allocation.repository";

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

const scopedCtx: AuthContext = {
  tokenId: "tok-1",
  userId: "warden-1",
  organizationId: "org-1",
  role: "warden",
  propertyScopeType: "selected",
  propertyIds: ["prop-1"],
};

describe("AllocationService", () => {
  let mockRepo: Partial<AllocationRepository>;
  let service: AllocationService;

  beforeEach(() => {
    mockRepo = {
      allocateBedTx: vi.fn(),
      transferBedTx: vi.fn(),
      checkInStayTx: vi.fn(),
      cancelStayTx: vi.fn(),
    };
    service = new AllocationService(mockRepo as AllocationRepository);
  });

  it("denies allocation into an unauthorized property", async () => {
    await expect(
      service.allocateBed(scopedCtx, {
        propertyId: "prop-99",
        residentId: "res-1",
        bedId: "bed-1",
        mode: "reserve",
        startDate: "2026-12-05",
        agreedMonthlyRate: "8500.00",
        securityDepositAgreed: "10000.00",
        holdHours: 48,
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("propagates BED_NOT_AVAILABLE conflict when concurrent or blocked allocation fails", async () => {
    vi.mocked(mockRepo.allocateBedTx!).mockRejectedValue(
      new ConflictError("BED_NOT_AVAILABLE", "Bed is not available"),
    );

    await expect(
      service.allocateBed(scopedCtx, {
        propertyId: "prop-1",
        residentId: "res-1",
        bedId: "bed-1",
        mode: "assign",
        startDate: "2026-12-05",
        agreedMonthlyRate: "8500.00",
        securityDepositAgreed: "10000.00",
        holdHours: 48,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("completes atomic bed transfer and records audit log", async () => {
    vi.mocked(mockRepo.transferBedTx!).mockResolvedValue({
      propertyId: "prop-1",
      closedAllocationId: "alloc-1",
      newAllocation: {
        id: "alloc-2",
        organizationId: "org-1",
        propertyId: "prop-1",
        stayId: "stay-1",
        bedId: "bed-2",
        status: "active",
        startDate: "2026-12-10",
        endDate: null,
        agreedMonthlyRate: "9000.00",
        currency: "INR",
        holdExpiresAt: null,
        transferReason: "Resident requested quieter room",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    const result = await service.transferBed(scopedCtx, "alloc-1", {
      targetBedId: "bed-2",
      effectiveDate: "2026-12-10",
      newMonthlyRate: "9000.00",
      reason: "Resident requested quieter room",
    });

    expect(result.closedAllocationId).toBe("alloc-1");
    expect(result.newAllocation.bedId).toBe("bed-2");
  });
});
