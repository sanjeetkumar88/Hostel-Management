import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError } from "@/shared/errors/app-error";
import { MaintenanceService } from "../services/maintenance.service";
import type { MaintenanceRepository } from "../repositories/maintenance.repository";

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

const residentCtx: AuthContext = {
  tokenId: "tok-1",
  userId: "res-user-1",
  organizationId: "org-1",
  role: "resident",
  propertyScopeType: "selected",
  propertyIds: ["prop-1"],
};

const maintCtx: AuthContext = {
  tokenId: "tok-2",
  userId: "maint-1",
  organizationId: "org-1",
  role: "maintenance",
  propertyScopeType: "selected",
  propertyIds: ["prop-1"],
};

describe("MaintenanceService", () => {
  let mockRepo: Partial<MaintenanceRepository>;
  let service: MaintenanceService;

  beforeEach(() => {
    mockRepo = {
      list: vi.fn().mockResolvedValue({ items: [], total: 0 }),
      findById: vi.fn(),
    };
    service = new MaintenanceService(mockRepo as MaintenanceRepository);
  });

  it("scopes resident ticket listing strictly to the resident's own userId", async () => {
    await service.listTickets(residentCtx, { page: 1, limit: 20 });
    expect(mockRepo.list).toHaveBeenCalledWith(
      expect.objectContaining({ onlyCreatedBy: "res-user-1" }),
    );
  });

  it("denies maintenance staff from updating tickets in an unauthorized property", async () => {
    vi.mocked(mockRepo.findById!).mockResolvedValue({
      id: "t-1",
      organizationId: "org-1",
      propertyId: "prop-2",
      roomId: null,
      residentId: null,
      category: "Electrical",
      description: "Fan broken",
      photoS3Key: null,
      priority: "medium",
      status: "open",
      assignedTo: null,
      createdBy: "res-user-2",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.updateTicket(maintCtx, "t-1", { status: "in_progress" }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });
});
