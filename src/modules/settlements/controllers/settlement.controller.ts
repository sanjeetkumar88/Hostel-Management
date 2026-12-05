import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { executeIdempotent } from "@/shared/http/idempotency";
import { handleRouteError, okResponse } from "@/shared/response/api-response";
import { SettlementService } from "../services/settlement.service";
import {
  createCheckoutNoticeSchema,
  settleCheckoutSchema,
} from "../validators/settlement.validator";

export class SettlementController {
  constructor(private readonly settlementService: SettlementService) {}

  createNotice = async (req: NextRequest, stayId: string) => {
    try {
      const ctx = await requireAuth("settlements:write");
      const body = createCheckoutNoticeSchema.parse(await req.json());
      const notice = await this.settlementService.createNotice(ctx, stayId, body);
      return okResponse(notice, "Checkout notice recorded", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  settle = async (req: NextRequest, checkoutId: string) => {
    try {
      const ctx = await requireAuth("settlements:write");
      const rawBody = await req.json();
      const body = settleCheckoutSchema.parse(rawBody);
      return await executeIdempotent(
        req,
        ctx,
        `POST:/api/v1/checkouts/${checkoutId}/settle`,
        rawBody,
        async () => {
          const settlement = await this.settlementService.settleCheckout(ctx, checkoutId, body);
          return {
            status: 200,
            body: {
              success: true,
              message: "Checkout settled and bed released",
              data: settlement,
            },
          };
        },
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
