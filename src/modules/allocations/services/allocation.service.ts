import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError } from "@/shared/errors/app-error";
import { AllocationRepository } from "../repositories/allocation.repository";
import type {
  CheckInStayInput,
  CreateAllocationInput,
  ListAllocationsQuery,
  TransferAllocationInput,
} from "../validators/allocation.validator";

export class AllocationService {
  constructor(private readonly allocationRepo: AllocationRepository) {}

  async listAllocations(ctx: AuthContext, query: ListAllocationsQuery) {
    if (query.propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, query.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    return this.allocationRepo.list({
      organizationId: ctx.organizationId,
      propertyScopeType: ctx.propertyScopeType,
      authorizedPropertyIds: ctx.propertyIds,
      propertyId: query.propertyId,
      page: query.page,
      limit: query.limit,
    });
  }

  async allocateBed(ctx: AuthContext, input: CreateAllocationInput) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, input.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const result = await this.allocationRepo.allocateBedTx({
      organizationId: ctx.organizationId,
      ...input,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: input.mode === "assign" ? "allocation.assigned" : "allocation.reserved",
      entityType: "bed_allocation",
      entityId: result.allocation.id,
      afterSummary: {
        stayId: result.stay.id,
        bedId: input.bedId,
        startDate: input.startDate,
      },
    });

    return result;
  }

  async transferBed(ctx: AuthContext, allocationId: string, input: TransferAllocationInput) {
    const result = await this.allocationRepo.transferBedTx({
      organizationId: ctx.organizationId,
      allocationId,
      ...input,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: result.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "allocation.transferred",
      entityType: "bed_allocation",
      entityId: result.newAllocation.id,
      reason: input.reason,
      beforeSummary: { closedAllocationId: result.closedAllocationId },
      afterSummary: { targetBedId: input.targetBedId, effectiveDate: input.effectiveDate },
    });

    return result;
  }

  async checkInStay(ctx: AuthContext, stayId: string, input: CheckInStayInput) {
    const stay = await this.allocationRepo.checkInStayTx({
      organizationId: ctx.organizationId,
      stayId,
      ...input,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: stay.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "stay.checked_in",
      entityType: "stay",
      entityId: stay.id,
      afterSummary: { checkInDate: input.checkInDate },
    });

    return stay;
  }

  async cancelStay(ctx: AuthContext, stayId: string) {
    const stay = await this.allocationRepo.cancelStayTx(ctx.organizationId, stayId);

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: stay.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "stay.cancelled",
      entityType: "stay",
      entityId: stay.id,
    });

    return stay;
  }
}
