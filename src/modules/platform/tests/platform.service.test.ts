import { describe, it, expect, vi, beforeEach } from "vitest";
import { hasPermission } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { ConflictError } from "@/shared/errors/app-error";
import { PlatformService, type PlatformRepository } from "../index";

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

const platformAdminCtx: AuthContext = {
  tokenId: "tok-1",
  userId: "plat-1",
  organizationId: "platform",
  role: "platform_super_admin",
  propertyScopeType: "all",
  propertyIds: [],
};

describe("PlatformService & Super Admin Isolation", () => {
  let mockRepo: Partial<PlatformRepository>;
  let service: PlatformService;

  beforeEach(() => {
    mockRepo = {
      findUserByEmailAnywhere: vi.fn(),
      provisionOrganizationTx: vi.fn(),
      updateOrganizationTx: vi.fn(),
    };
    service = new PlatformService(mockRepo as PlatformRepository);
  });

  it("ensures platform_super_admin has zero direct tenant resident or ledger permissions", () => {
    expect(hasPermission("platform_super_admin", "residents:read")).toBe(false);
    expect(hasPermission("platform_super_admin", "ledger:read")).toBe(false);
    expect(hasPermission("platform_super_admin", "billing:write")).toBe(false);
  });

  it("provisions a new organization and PG owner atomically", async () => {
    vi.mocked(mockRepo.findUserByEmailAnywhere!).mockResolvedValue(null);
    vi.mocked(mockRepo.provisionOrganizationTx!).mockResolvedValue({
      organization: {
        id: "org-new",
        name: "Metro PG",
        mode: "pg",
        timezone: "Asia/Kolkata",
        status: "active",
        archivedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      owner: {
        id: "user-new",
        email: "owner@metropg.in",
        fullName: "Vikram Owner",
      },
    });

    const result = await service.provisionOrganization(platformAdminCtx, {
      organizationName: "Metro PG",
      mode: "pg",
      ownerFullName: "Vikram Owner",
      ownerEmail: "owner@metropg.in",
      ownerPassword: "StrongPassword123",
      planCode: "starter",
    });

    expect(result.organization.name).toBe("Metro PG");
    expect(result.owner.email).toBe("owner@metropg.in");
  });

  it("rejects duplicate owner email across platform", async () => {
    vi.mocked(mockRepo.findUserByEmailAnywhere!).mockResolvedValue({ id: "existing-user" });

    await expect(
      service.provisionOrganization(platformAdminCtx, {
        organizationName: "Metro PG",
        mode: "pg",
        ownerFullName: "Vikram Owner",
        ownerEmail: "owner@metropg.in",
        ownerPassword: "StrongPassword123",
        planCode: "starter",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
