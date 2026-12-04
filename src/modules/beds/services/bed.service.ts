import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import {
  AuthorizationError,
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from "@/shared/errors/app-error";
import { BedRepository } from "../repositories/bed.repository";
import type {
  CreateBedInput,
  ListBedsQuery,
  UpdateBedStatusInput,
} from "../validators/bed.validator";

export class BedService {
  constructor(private readonly bedRepo: BedRepository) {}

  async listBeds(ctx: AuthContext, propertyId: string, query: ListBedsQuery) {
    this.assertPropertyAccess(ctx, propertyId);
    const [listResult, summary] = await Promise.all([
      this.bedRepo.list({
        organizationId: ctx.organizationId,
        propertyId,
        status: query.status,
        isSellable: query.isSellable,
        roomId: query.roomId,
        page: query.page,
        limit: query.limit,
      }),
      this.bedRepo.getOccupancySummary(ctx.organizationId, propertyId),
    ]);
    return { ...listResult, summary };
  }

  async createBed(ctx: AuthContext, propertyId: string, input: CreateBedInput) {
    this.assertPropertyAccess(ctx, propertyId);

    const room = await this.bedRepo.findRoom(ctx.organizationId, propertyId, input.roomId);
    if (!room) {
      throw new NotFoundError("Room not found in this property");
    }

    const existing = await this.bedRepo.findByCode(ctx.organizationId, propertyId, input.bedCode);
    if (existing) {
      throw new ConflictError(
        "DUPLICATE_RESOURCE",
        `Bed code '${input.bedCode}' already exists in this property`,
      );
    }

    const created = await this.bedRepo.create({
      organizationId: ctx.organizationId,
      propertyId,
      ...input,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "bed.created",
      entityType: "bed",
      entityId: created.id,
      afterSummary: { bedCode: created.bedCode, isSellable: created.isSellable },
    });

    return created;
  }

  async updateBedStatus(ctx: AuthContext, bedId: string, input: UpdateBedStatusInput) {
    const existing = await this.bedRepo.findById(ctx.organizationId, bedId);
    if (!existing) {
      throw new NotFoundError("Bed not found");
    }

    this.assertPropertyAccess(ctx, existing.propertyId);

    if (existing.status === "occupied" || existing.status === "reserved") {
      throw new BusinessRuleError(
        "Cannot manually change status of an occupied or reserved bed; use checkout or cancellation",
      );
    }

    // Blocked/maintenance/cleaning beds are never sellable while in that state
    const nextIsSellable =
      input.status === "vacant" ? (input.isSellable ?? true) : false;

    const updated = await this.bedRepo.updateStatus({
      organizationId: ctx.organizationId,
      bedId,
      status: input.status,
      isSellable: nextIsSellable,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: existing.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "bed.status_updated",
      entityType: "bed",
      entityId: bedId,
      reason: input.reason,
      beforeSummary: { status: existing.status, isSellable: existing.isSellable },
      afterSummary: { status: input.status, isSellable: nextIsSellable },
    });

    return updated;
  }

  private assertPropertyAccess(ctx: AuthContext, propertyId: string) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }
  }
}
