import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, ConflictError, NotFoundError } from "@/shared/errors/app-error";
import { PropertyService } from "../services/property.service";
import type { PropertyRepository } from "../repositories/property.repository";

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

const ownerCtx: AuthContext = {
  sessionId: "sess-1",
  userId: "user-1",
  organizationId: "org-1",
  role: "owner",
  propertyScopeType: "all",
  propertyIds: [],
};

const scopedAdminCtx: AuthContext = {
  sessionId: "sess-2",
  userId: "user-2",
  organizationId: "org-1",
  role: "hostel_admin",
  propertyScopeType: "selected",
  propertyIds: ["prop-1"],
};

describe("PropertyService", () => {
  let mockRepo: Partial<PropertyRepository>;
  let service: PropertyService;

  beforeEach(() => {
    mockRepo = {
      findByCode: vi.fn(),
      create: vi.fn(),
      findById: vi.fn(),
      archive: vi.fn(),
    };
    service = new PropertyService(mockRepo as PropertyRepository);
  });

  it("creates a property when code is unique in the organization", async () => {
    vi.mocked(mockRepo.findByCode!).mockResolvedValue(null);
    vi.mocked(mockRepo.create!).mockResolvedValue({
      id: "prop-1",
      organizationId: "org-1",
      name: "Sunrise PG",
      code: "SUN01",
      address: "Koramangala, Bengaluru",
      noticePeriodDays: 30,
      archivedAt: null,
      createdAt: new Date(),
    });

    const created = await service.createProperty(ownerCtx, {
      name: "Sunrise PG",
      code: "SUN01",
      address: "Koramangala, Bengaluru",
      noticePeriodDays: 30,
    });

    expect(created.code).toBe("SUN01");
    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org-1", code: "SUN01" }),
    );
  });

  it("rejects duplicate property code within the same organization", async () => {
    vi.mocked(mockRepo.findByCode!).mockResolvedValue({
      id: "prop-1",
      organizationId: "org-1",
      name: "Sunrise PG",
      code: "SUN01",
      address: "Koramangala, Bengaluru",
      noticePeriodDays: 30,
      archivedAt: null,
      createdAt: new Date(),
    });

    await expect(
      service.createProperty(ownerCtx, {
        name: "Another PG",
        code: "SUN01",
        address: "Indiranagar, Bengaluru",
        noticePeriodDays: 30,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("denies access when scoped staff attempts to archive an unauthorized property", async () => {
    await expect(service.archiveProperty(scopedAdminCtx, "prop-999")).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });

  it("returns NotFoundError when property belongs to another organization", async () => {
    vi.mocked(mockRepo.findById!).mockResolvedValue(null);

    await expect(service.archiveProperty(ownerCtx, "prop-other-org")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
