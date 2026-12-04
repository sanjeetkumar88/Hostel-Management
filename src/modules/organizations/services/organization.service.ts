import { auditService } from "@/modules/audit";
import type { AuthContext } from "@/shared/auth/session-context";
import { NotFoundError } from "@/shared/errors/app-error";
import { OrganizationRepository } from "../repositories/organization.repository";
import type { UpdateOrganizationInput } from "../validators/organization.validator";

export class OrganizationService {
  constructor(private readonly orgRepo: OrganizationRepository) {}

  async getCurrent(ctx: AuthContext) {
    const org = await this.orgRepo.findById(ctx.organizationId);
    if (!org) throw new NotFoundError("Organization not found");
    return org;
  }

  async updateCurrent(ctx: AuthContext, input: UpdateOrganizationInput) {
    const existing = await this.orgRepo.findById(ctx.organizationId);
    if (!existing) throw new NotFoundError("Organization not found");

    const updated = await this.orgRepo.update(ctx.organizationId, input);
    if (!updated) throw new NotFoundError("Organization not found");

    await auditService.record({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "organization.updated",
      entityType: "organization",
      entityId: ctx.organizationId,
      beforeSummary: { name: existing.name, mode: existing.mode, timezone: existing.timezone },
      afterSummary: { name: updated.name, mode: updated.mode, timezone: updated.timezone },
    });

    return updated;
  }
}
