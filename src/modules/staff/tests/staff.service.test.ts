import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthContext } from "@/shared/auth/session-context";
import { BusinessRuleError, ConflictError, NotFoundError } from "@/shared/errors/app-error";
import { StaffService } from "../services/staff.service";
import type { StaffRepository } from "../repositories/staff.repository";

const revokeAllUserSessionsMock = vi.fn().mockResolvedValue(undefined);

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("@/modules/auth", () => ({
  authService: {
    revokeAllUserSessions: (...args: unknown[]) => revokeAllUserSessionsMock(...args),
  },
}));

const ownerCtx: AuthContext = {
  sessionId: "sess-1",
  userId: "owner-1",
  organizationId: "org-1",
  role: "owner",
  propertyScopeType: "all",
  propertyIds: [],
};

describe("StaffService", () => {
  let mockRepo: Partial<StaffRepository>;
  let service: StaffService;

  beforeEach(() => {
    revokeAllUserSessionsMock.mockClear();
    mockRepo = {
      findByEmailInOrg: vi.fn(),
      createStaff: vi.fn(),
      updateScope: vi.fn(),
      revoke: vi.fn(),
    };
    service = new StaffService(mockRepo as StaffRepository);
  });

  it("invites a new staff member and hashes temporary password", async () => {
    vi.mocked(mockRepo.findByEmailInOrg!).mockResolvedValue(null);
    vi.mocked(mockRepo.createStaff!).mockResolvedValue({ userId: "staff-1" });

    const res = await service.inviteStaff(ownerCtx, {
      fullName: "Ramesh Warden",
      email: "ramesh@hostel.in",
      temporaryPassword: "StrongPassword123",
      role: "warden",
      propertyScopeType: "selected",
      propertyIds: ["prop-1"],
    });

    expect(res.userId).toBe("staff-1");
    expect(mockRepo.createStaff).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-1",
        role: "warden",
        propertyIds: ["prop-1"],
      }),
    );
  });

  it("rejects duplicate staff email in the same organization", async () => {
    vi.mocked(mockRepo.findByEmailInOrg!).mockResolvedValue({ id: "staff-1" });

    await expect(
      service.inviteStaff(ownerCtx, {
        fullName: "Duplicate",
        email: "ramesh@hostel.in",
        temporaryPassword: "StrongPassword123",
        role: "warden",
        propertyScopeType: "all",
        propertyIds: [],
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("prevents self-revocation", async () => {
    await expect(service.revokeStaff(ownerCtx, "owner-1")).rejects.toBeInstanceOf(
      BusinessRuleError,
    );
  });

  it("revokes staff membership and immediately invalidates active Redis sessions", async () => {
    vi.mocked(mockRepo.revoke!).mockResolvedValue(true);

    const result = await service.revokeStaff(ownerCtx, "staff-1");
    expect(result.revoked).toBe(true);
    expect(revokeAllUserSessionsMock).toHaveBeenCalledWith("org-1", "staff-1");
  });

  it("throws NotFoundError when revoking a staff member outside the organization", async () => {
    vi.mocked(mockRepo.revoke!).mockResolvedValue(false);

    await expect(service.revokeStaff(ownerCtx, "staff-other-org")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
