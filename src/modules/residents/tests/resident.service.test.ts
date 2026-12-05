import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, BusinessRuleError } from "@/shared/errors/app-error";
import { ResidentService } from "../services/resident.service";
import type { ResidentRepository } from "../repositories/resident.repository";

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

describe("ResidentService", () => {
  let mockRepo: Partial<ResidentRepository>;
  let service: ResidentService;

  beforeEach(() => {
    mockRepo = {
      findByPhone: vi.fn(),
      create: vi.fn(),
      findById: vi.fn(),
      addDocument: vi.fn(),
    };
    service = new ResidentService(mockRepo as ResidentRepository);
  });

  it("resumes existing resident onboarding without creating a duplicate", async () => {
    vi.mocked(mockRepo.findByPhone!).mockResolvedValue({
      id: "res-1",
      organizationId: "org-1",
      propertyId: "prop-1",
      userId: null,
      fullName: "Arjun Sharma",
      phone: "9876543210",
      email: null,
      emergencyContactName: "Father",
      emergencyContactPhone: "9876543211",
      kycStatus: "pending",
      archivedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.onboardResident(scopedCtx, {
      propertyId: "prop-1",
      fullName: "Arjun Sharma",
      phone: "9876543210",
      emergencyContactName: "Father",
      emergencyContactPhone: "9876543211",
    });

    expect(result.resumed).toBe(true);
    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it("denies onboarding into an unauthorized property", async () => {
    await expect(
      service.onboardResident(scopedCtx, {
        propertyId: "prop-2",
        fullName: "Arjun Sharma",
        phone: "9876543210",
        emergencyContactName: "Father",
        emergencyContactPhone: "9876543211",
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("rejects document registration with an unscoped S3 key", async () => {
    vi.mocked(mockRepo.findById!).mockResolvedValue({
      id: "res-1",
      organizationId: "org-1",
      propertyId: "prop-1",
      userId: null,
      fullName: "Arjun Sharma",
      phone: "9876543210",
      email: null,
      emergencyContactName: "Father",
      emergencyContactPhone: "9876543211",
      kycStatus: "pending",
      archivedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.registerDocument(scopedCtx, "res-1", {
        docType: "id_proof",
        s3Key: "org-2/residents/res-1/id.pdf",
        verificationStatus: "pending",
      }),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });
});
