import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import { BusinessRuleError } from "@/shared/errors/app-error";
import { SubscriptionService, type SubscriptionRepository } from "../index";

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

const ownerCtx: AuthContext = {
  tokenId: "tok-1",
  userId: "owner-1",
  organizationId: "org-1",
  role: "owner",
  propertyScopeType: "all",
  propertyIds: [],
};

describe("SubscriptionService (FR-17)", () => {
  let mockRepo: Partial<SubscriptionRepository>;
  let service: SubscriptionService;

  beforeEach(() => {
    mockRepo = {
      findOrCreate: vi.fn().mockResolvedValue({
        id: "sub-1",
        organizationId: "org-1",
        planCode: "starter",
        bedLimit: 50,
        propertyLimit: 1,
        status: "active",
      }),
      getUsageCounts: vi.fn(),
      updatePlan: vi.fn(),
      exportOrganizationSnapshot: vi.fn().mockResolvedValue({
        organization: { id: "org-1" },
        properties: [],
        residents: [],
        beds: [],
      }),
    };
    service = new SubscriptionService(mockRepo as SubscriptionRepository);
  });

  it("blocks downgrading to a plan whose bed limit is below current usage", async () => {
    vi.mocked(mockRepo.getUsageCounts!).mockResolvedValue({ propertyCount: 1, bedCount: 25 });

    await expect(service.changePlan(ownerCtx, "free")).rejects.toBeInstanceOf(BusinessRuleError);
  });

  it("allows organization data export (FR-17) without blocking", async () => {
    const exported = await service.exportOrganizationData(ownerCtx);
    expect(exported.organization).toEqual({ id: "org-1" });
  });
});
