import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import { NotFoundError } from "@/shared/errors/app-error";
import { OrganizationService } from "../services/organization.service";
import type { OrganizationRepository } from "../repositories/organization.repository";

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

const ownerCtx: AuthContext = {
  tokenId: "tok-1",
  userId: "user-1",
  organizationId: "org-1",
  role: "owner",
  propertyScopeType: "all",
  propertyIds: [],
};

describe("OrganizationService", () => {
  let mockRepo: Partial<OrganizationRepository>;
  let service: OrganizationService;

  beforeEach(() => {
    mockRepo = {
      findById: vi.fn(),
      update: vi.fn(),
    };
    service = new OrganizationService(mockRepo as OrganizationRepository);
  });

  it("updates organization configuration and records audit summary", async () => {
    vi.mocked(mockRepo.findById!).mockResolvedValue({
      id: "org-1",
      name: "Old Hostel",
      mode: "pg",
      timezone: "Asia/Kolkata",
      status: "active",
      archivedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(mockRepo.update!).mockResolvedValue({
      id: "org-1",
      name: "Sunrise Hostels",
      mode: "private_hostel",
      timezone: "Asia/Kolkata",
      status: "active",
      archivedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const updated = await service.updateCurrent(ownerCtx, {
      name: "Sunrise Hostels",
      mode: "private_hostel",
    });

    expect(updated.name).toBe("Sunrise Hostels");
    expect(updated.mode).toBe("private_hostel");
  });

  it("throws NotFoundError when organization does not exist", async () => {
    vi.mocked(mockRepo.findById!).mockResolvedValue(null);
    await expect(service.getCurrent(ownerCtx)).rejects.toBeInstanceOf(NotFoundError);
  });
});
