import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError } from "@/shared/errors/app-error";
import { BillingRepository } from "../repositories/billing.repository";
import type {
  ApplyLateFeesInput,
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
      discounts: input.discounts,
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

  async applyOverdueLateFees(ctx: AuthContext, input: ApplyLateFeesInput) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, input.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const asOfDate = input.asOfDate ?? new Date().toISOString().slice(0, 10);
    const result = await this.billingRepo.applyOverdueLateFeesTx({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      lateFeeAmount: input.lateFeeAmount,
      asOfDate,
      actorId: ctx.userId,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "billing.overdue_late_fees_applied",
      entityType: "property",
      entityId: input.propertyId,
      afterSummary: { asOfDate, updatedCount: result.updatedCount },
    });

    return result;
  }
}
