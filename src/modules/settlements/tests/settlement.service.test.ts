import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import { BusinessRuleError, ConflictError } from "@/shared/errors/app-error";
import { SettlementService } from "../services/settlement.service";
import type { SettlementRepository } from "../repositories/settlement.repository";

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

const accountantCtx: AuthContext = {
  tokenId: "tok-1",
  userId: "acc-1",
  organizationId: "org-1",
  role: "accountant",
  propertyScopeType: "all",
  propertyIds: [],
};

describe("SettlementService", () => {
  let mockRepo: Partial<SettlementRepository>;
  let service: SettlementService;

  beforeEach(() => {
    mockRepo = {
      settleCheckoutTx: vi.fn(),
    };
    service = new SettlementService(mockRepo as SettlementRepository);
  });

  it("rejects refund exceeding refundable deposit balance", async () => {
    vi.mocked(mockRepo.settleCheckoutTx!).mockRejectedValue(
      new BusinessRuleError("Refund amount exceeds refundable balance"),
    );

    await expect(
      service.settleCheckout(accountantCtx, "notice-1", {
        damageDeducted: "2000.00",
        refundAmount: "9000.00",
        refundMode: "bank_transfer",
        actualExitDate: "2026-12-31",
      }),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });

  it("prevents duplicate checkout settlement", async () => {
    vi.mocked(mockRepo.settleCheckoutTx!).mockRejectedValue(
      new ConflictError("DUPLICATE_RESOURCE", "Checkout has already been settled"),
    );

    await expect(
      service.settleCheckout(accountantCtx, "notice-1", {
        damageDeducted: "0.00",
        refundAmount: "8000.00",
        refundMode: "upi_transfer",
        actualExitDate: "2026-12-31",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
