import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError } from "@/shared/errors/app-error";
import { ExpenseRepository } from "../repositories/expense.repository";
import type {
  CreateExpenseInput,
  ListExpensesQuery,
} from "../validators/expense.validator";

export class ExpenseService {
  constructor(private readonly expenseRepo: ExpenseRepository) {}

  async listExpenses(ctx: AuthContext, query: ListExpensesQuery) {
    if (query.propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, query.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const [listResult, summary] = await Promise.all([
      this.expenseRepo.list({
        organizationId: ctx.organizationId,
        propertyScopeType: ctx.propertyScopeType,
        authorizedPropertyIds: ctx.propertyIds,
        propertyId: query.propertyId,
        page: query.page,
        limit: query.limit,
      }),
      this.expenseRepo.getFinanceSummary(ctx.organizationId, query.propertyId),
    ]);

    return { ...listResult, summary };
  }

  async recordExpense(ctx: AuthContext, input: CreateExpenseInput) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, input.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const created = await this.expenseRepo.create({
      organizationId: ctx.organizationId,
      ...input,
      recordedBy: ctx.userId,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "expense.recorded",
      entityType: "expense",
      entityId: created.id,
      afterSummary: { category: input.category, amount: input.amount },
    });

    return created;
  }
}
