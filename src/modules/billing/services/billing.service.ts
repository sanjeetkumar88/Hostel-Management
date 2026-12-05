import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError } from "@/shared/errors/app-error";
import { BillingRepository } from "../repositories/billing.repository";
import type {
  ListInvoicesQuery,
  RunBillingCycleInput,
} from "../validators/billing.validator";

export class BillingService {
  constructor(private readonly billingRepo: BillingRepository) {}

  async listInvoices(ctx: AuthContext, query: ListInvoicesQuery) {
    if (query.propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, query.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    return this.billingRepo.listInvoices({
      organizationId: ctx.organizationId,
      propertyScopeType: ctx.propertyScopeType,
      authorizedPropertyIds: ctx.propertyIds,
      propertyId: query.propertyId,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });
  }

  async runBillingCycle(ctx: AuthContext, input: RunBillingCycleInput) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, input.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const result = await this.billingRepo.runCycleTx({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      billingCycle: input.billingCycle,
      dueDate: input.dueDate,
      discountPaise: input.discountPaise,
      lateFeePaise: input.lateFeePaise,
      startedBy: ctx.userId,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "billing.cycle_run",
      entityType: "billing_run",
      entityId: result.run.id,
      afterSummary: {
        billingCycle: input.billingCycle,
        invoicesCreated: result.invoicesCreated,
      },
    });

    return result;
  }
}
