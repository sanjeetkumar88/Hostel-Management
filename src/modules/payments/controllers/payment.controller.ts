import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { executeIdempotent } from "@/shared/http/idempotency";
import { handleRouteError, okResponse, paginatedResponse } from "@/shared/response/api-response";
import { PaymentService } from "../services/payment.service";
import {
  initiateOnlinePaymentSchema,
  listPaymentsQuerySchema,
  recordOfflinePaymentSchema,
  verifyOnlinePaymentSchema,
} from "../validators/payment.validator";

export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  list = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("payments:read");
      const query = listPaymentsQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total } = await this.paymentService.listPayments(ctx, query);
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

  initiateOnline = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("payments:record");
      const rawBody = await req.json();
      const body = initiateOnlinePaymentSchema.parse(rawBody);
      return await executeIdempotent(
        req,
        ctx,
        "POST:/api/v1/payments/online/initiate",
        rawBody,
        async () => {
          const order = await this.paymentService.initiateOnlinePayment(ctx, body);
          return {
            status: 201,
            body: { success: true, message: "Payment order initiated", data: order },
          };
        },
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };

  verifyOnline = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("payments:record");
      const body = verifyOnlinePaymentSchema.parse(await req.json());
      const result = await this.paymentService.verifyOnlinePayment(ctx, body);
      return okResponse(result, "Online payment verified and captured");
    } catch (error) {
      return handleRouteError(error);
    }
  };

  webhook = async (req: NextRequest, provider: string) => {
    try {
      const rawBody = await req.text();
      const signature =
        req.headers.get("x-razorpay-signature") ?? req.headers.get("x-webhook-signature") ?? "";
      const result = await this.paymentService.handleWebhook(provider, rawBody, signature);
      return NextResponse.json({ success: true, data: result }, { status: 200 });
    } catch (error) {
      return handleRouteError(error);
    }
  };

  recordOffline = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("payments:record");
      const rawBody = await req.json();
      const body = recordOfflinePaymentSchema.parse(rawBody);
      return await executeIdempotent(req, ctx, "POST:/api/v1/payments/offline", rawBody, async () => {
        const created = await this.paymentService.recordOfflinePayment(ctx, body);
        return {
          status: 201,
          body: { success: true, message: "Offline payment recorded", data: created },
        };
      });
    } catch (error) {
      return handleRouteError(error);
    }
  };

  approve = async (_req: NextRequest, paymentId: string) => {
    try {
      const ctx = await requireAuth("payments:reconcile");
      const approved = await this.paymentService.approveOfflinePayment(ctx, paymentId);
      return okResponse(approved, "Payment approved and reconciled");
    } catch (error) {
      return handleRouteError(error);
    }
  };

  reconcile = async (_req: NextRequest, paymentId: string) => {
    try {
      const ctx = await requireAuth("payments:record");
      const result = await this.paymentService.reconcileOnlinePayment(ctx, paymentId);
      return okResponse(
        result,
        result.synced ? "Razorpay payment status synced" : "Payment still pending on Razorpay",
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
