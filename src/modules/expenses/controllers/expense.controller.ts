import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";
import { ExpenseService } from "../services/expense.service";
import {
  createExpenseSchema,
  listExpensesQuerySchema,
} from "../validators/expense.validator";

export class ExpenseController {
  constructor(private readonly expenseService: ExpenseService) {}

  list = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("expenses:read");
      const query = listExpensesQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total, summary } = await this.expenseService.listExpenses(ctx, query);
      return NextResponse.json(
        {
          success: true,
          data: items,
          summary,
          pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages: Math.ceil(total / query.limit),
          },
        },
        { status: 200 },
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };

  create = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("expenses:write");
      const body = createExpenseSchema.parse(await req.json());
      const created = await this.expenseService.recordExpense(ctx, body);
      return okResponse(created, "Expense recorded successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
