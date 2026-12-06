import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { executeIdempotent } from "@/shared/http/idempotency";
import { handleRouteError, okResponse, paginatedResponse } from "@/shared/response/api-response";
import { BillingService } from "../services/billing.service";
import {
  applyLateFeesSchema,
  listInvoicesQuerySchema,
  runBillingCycleSchema,
} from "../validators/billing.validator";

export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  listInvoices = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("billing:read");
      const query = listInvoicesQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total } = await this.billingService.listInvoices(ctx, query);
      return paginatedResponse(items, {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      });
    } catch (error) {
      return handleRouteError(error);
    }
  };

  runCycle = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("billing:write");
      const rawBody = await req.json();
      const body = runBillingCycleSchema.parse(rawBody);
      return await executeIdempotent(req, ctx, "POST:/api/v1/billing/runs", rawBody, async () => {
        const result = await this.billingService.runBillingCycle(ctx, body);
        return {
          status: 201,
          body: {
            success: true,
            message: `Billing cycle ${body.billingCycle} completed (${result.invoicesCreated} invoices generated)`,
            data: result,
          },
        };
      });
    } catch (error) {
      return handleRouteError(error);
    }
  };

  applyLateFees = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("billing:write");
      const body = applyLateFeesSchema.parse(await req.json());
      const result = await this.billingService.applyOverdueLateFees(ctx, body);
      return okResponse(
        result,
        `Applied late fees to ${result.updatedCount} overdue invoice(s)`,
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
