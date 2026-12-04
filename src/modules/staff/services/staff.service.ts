import { hash } from "@node-rs/argon2";
import { auditService } from "@/modules/audit";
import { authService } from "@/modules/auth";
import type { AuthContext } from "@/shared/auth/session-context";
import { BusinessRuleError, ConflictError, NotFoundError } from "@/shared/errors/app-error";
import { StaffRepository } from "../repositories/staff.repository";
import type {
  InviteStaffInput,
  ListStaffQuery,
  UpdateStaffScopeInput,
} from "../validators/staff.validator";

export class StaffService {
  constructor(private readonly staffRepo: StaffRepository) {}

  async listStaff(ctx: AuthContext, query: ListStaffQuery) {
    return this.staffRepo.list({
      organizationId: ctx.organizationId,
      page: query.page,
      limit: query.limit,
    });
  }

  async inviteStaff(ctx: AuthContext, input: InviteStaffInput) {
    const existing = await this.staffRepo.findByEmailInOrg(ctx.organizationId, input.email);
    if (existing) {
      throw new ConflictError("DUPLICATE_RESOURCE", "A staff member with this email already exists");
    }

    const passwordHash = await hash(input.temporaryPassword);
    const { userId } = await this.staffRepo.createStaff({
      organizationId: ctx.organizationId,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: input.role,
      propertyScopeType: input.propertyScopeType,
      propertyIds: input.propertyScopeType === "all" ? [] : input.propertyIds,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "staff.invited",
      entityType: "user",
      entityId: userId,
      afterSummary: { role: input.role, propertyScopeType: input.propertyScopeType },
    });

    return { userId };
  }

  async updateScope(ctx: AuthContext, targetUserId: string, input: UpdateStaffScopeInput) {
    const updated = await this.staffRepo.updateScope({
      organizationId: ctx.organizationId,
      userId: targetUserId,
      role: input.role,
      propertyScopeType: input.propertyScopeType,
      propertyIds: input.propertyScopeType === "all" ? [] : input.propertyIds,
    });

    if (!updated) {
      throw new NotFoundError("Staff member not found");
    }

    await authService.revokeAllUserSessions(ctx.organizationId, targetUserId);

    await auditService.record({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "staff.scope_updated",
      entityType: "user",
      entityId: targetUserId,
      afterSummary: { role: input.role, propertyScopeType: input.propertyScopeType },
    });

    return { userId: targetUserId, updated: true };
  }

  async revokeStaff(ctx: AuthContext, targetUserId: string) {
    if (ctx.userId === targetUserId) {
      throw new BusinessRuleError("You cannot revoke your own active access");
    }

    const revoked = await this.staffRepo.revoke(ctx.organizationId, targetUserId);
    if (!revoked) {
      throw new NotFoundError("Staff member not found");
    }

    await authService.revokeAllUserSessions(ctx.organizationId, targetUserId);

    await auditService.record({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "staff.revoked",
      entityType: "user",
      entityId: targetUserId,
    });

    return { userId: targetUserId, revoked: true };
  }
}
