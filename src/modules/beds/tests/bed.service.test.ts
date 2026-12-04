import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import {
  AuthorizationError,
  BusinessRuleError,
  ConflictError,
} from "@/shared/errors/app-error";
import { BedService } from "../services/bed.service";
import type { BedRepository } from "../repositories/bed.repository";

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

const scopedCtx: AuthContext = {
  tokenId: "tok-2",
  userId: "admin-1",
  organizationId: "org-1",
  role: "hostel_admin",
  propertyScopeType: "selected",
  propertyIds: ["prop-1"],
};

describe("BedService", () => {
  let mockRepo: Partial<BedRepository>;
  let service: BedService;

  beforeEach(() => {
    mockRepo = {
      findRoom: vi.fn(),
      findByCode: vi.fn(),
      findById: vi.fn(),
      create: vi.fn(),
      updateStatus: vi.fn(),
    };
    service = new BedService(mockRepo as BedRepository);
  });

  it("rejects duplicate bed code in the same property", async () => {
    vi.mocked(mockRepo.findRoom!).mockResolvedValue({
      id: "room-1",
      organizationId: "org-1",
      propertyId: "prop-1",
      floorId: "floor-1",
      blockId: null,
      roomTypeId: null,
      roomNumber: "101",
      physicalCapacity: 2,
      baseMonthlyRate: "8500.00",
      currency: "INR",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(mockRepo.findByCode!).mockResolvedValue({
      id: "bed-1",
      organizationId: "org-1",
      propertyId: "prop-1",
      roomId: "room-1",
      bedCode: "101-A",
      status: "vacant",
      isSellable: true,
      monthlyRate: "8500.00",
      currency: "INR",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.createBed(ownerCtx, "prop-1", {
        roomId: "room-1",
        bedCode: "101-A",
        monthlyRate: "8500.00",
        isSellable: true,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("forces isSellable=false when transitioning bed to maintenance", async () => {
    vi.mocked(mockRepo.findById!).mockResolvedValue({
      id: "bed-1",
      organizationId: "org-1",
      propertyId: "prop-1",
      roomId: "room-1",
      bedCode: "101-A",
      status: "vacant",
      isSellable: true,
      monthlyRate: "8500.00",
      currency: "INR",
    });
    vi.mocked(mockRepo.updateStatus!).mockResolvedValue({
      id: "bed-1",
      organizationId: "org-1",
      propertyId: "prop-1",
      roomId: "room-1",
      bedCode: "101-A",
      status: "maintenance",
      isSellable: false,
      monthlyRate: "8500.00",
      currency: "INR",
    });

    const updated = await service.updateBedStatus(ownerCtx, "bed-1", {
      status: "maintenance",
      reason: "Plumbing repair",
    });

    expect(updated?.status).toBe("maintenance");
    expect(updated?.isSellable).toBe(false);
    expect(mockRepo.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({ status: "maintenance", isSellable: false }),
    );
  });

  it("blocks manual status change when bed is occupied", async () => {
    vi.mocked(mockRepo.findById!).mockResolvedValue({
      id: "bed-1",
      organizationId: "org-1",
      propertyId: "prop-1",
      roomId: "room-1",
      bedCode: "101-A",
      status: "occupied",
      isSellable: true,
      monthlyRate: "8500.00",
      currency: "INR",
    });

    await expect(
      service.updateBedStatus(ownerCtx, "bed-1", { status: "vacant" }),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });

  it("denies access when scoped staff updates a bed in an unauthorized property", async () => {
    vi.mocked(mockRepo.findById!).mockResolvedValue({
      id: "bed-2",
      organizationId: "org-1",
      propertyId: "prop-2",
      roomId: "room-2",
      bedCode: "201-A",
      status: "vacant",
      isSellable: true,
      monthlyRate: "8500.00",
      currency: "INR",
    });

    await expect(
      service.updateBedStatus(scopedCtx, "bed-2", { status: "cleaning" }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });
});
