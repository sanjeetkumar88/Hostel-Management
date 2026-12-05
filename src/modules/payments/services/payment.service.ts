import crypto from "node:crypto";
import { getPaymentGatewayAdapter } from "@/infrastructure/payment-gateway/gateway.adapter";
import { RazorpayGatewayAdapter } from "@/infrastructure/payment-gateway/razorpay.adapter";
import { auditService } from "@/modules/audit";
import { toPaise } from "@/modules/billing/domain/money";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import {
  AuthenticationError,
  AuthorizationError,
  BusinessRuleError,
  NotFoundError,
} from "@/shared/errors/app-error";
import { PaymentRepository } from "../repositories/payment.repository";
import {
  paymentWebhookSchema,
  type InitiateOnlinePaymentInput,
  type ListPaymentsQuery,
  type RecordOfflinePaymentInput,
  type VerifyOnlinePaymentInput,
} from "../validators/payment.validator";

export class PaymentService {
  constructor(private readonly paymentRepo: PaymentRepository) {}

  async listPayments(ctx: AuthContext, query: ListPaymentsQuery) {
    if (query.propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, query.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    return this.paymentRepo.list({
      organizationId: ctx.organizationId,
      propertyScopeType: ctx.propertyScopeType,
      authorizedPropertyIds: ctx.propertyIds,
      propertyId: query.propertyId,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });
  }

  async initiateOnlinePayment(ctx: AuthContext, input: InitiateOnlinePaymentInput) {
    const stay = await this.paymentRepo.findStay(ctx.organizationId, input.stayId);
    if (!stay) throw new NotFoundError("Stay not found");
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, stay.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const amountPaise = toPaise(input.amount);
    if (amountPaise <= 0) {
      throw new BusinessRuleError("Payment amount must be greater than zero");
    }

    // Call external gateway OUTSIDE any DB transaction
    const gateway = getPaymentGatewayAdapter();
    const order = await gateway.createOrder({
      amountPaise,
      currency: "INR",
      receiptRef: stay.id.slice(0, 8),
    });

    const payment = await this.paymentRepo.createPendingOnlinePayment({
      organizationId: ctx.organizationId,
      propertyId: stay.propertyId,
      stayId: stay.id,
      mode: input.mode,
      amount: input.amount,
      provider: order.provider,
      providerOrderId: order.providerOrderId,
    });

    return {
      ...payment,
      gateway: order,
    };
  }

  async verifyOnlinePayment(ctx: AuthContext, input: VerifyOnlinePaymentInput) {
    const gateway = getPaymentGatewayAdapter("razorpay");
    if (gateway instanceof RazorpayGatewayAdapter) {
      const valid = gateway.verifyCheckoutSignature(
        input.razorpayOrderId,
        input.razorpayPaymentId,
        input.razorpaySignature,
      );
      if (!valid) {
        throw new AuthenticationError("Invalid Razorpay payment signature");
      }
    }

    return this.paymentRepo.processWebhookEventTx({
      provider: gateway.providerName,
      eventId: `verify_${input.razorpayPaymentId}`,
      eventType: "payment.captured",
      providerOrderId: input.razorpayOrderId,
      providerPaymentId: input.razorpayPaymentId,
      rawPayload: input,
    });
  }

  async reconcileOnlinePayment(ctx: AuthContext, paymentId: string) {
    const payment = await this.paymentRepo.findById(ctx.organizationId, paymentId);
    if (!payment) throw new NotFoundError("Payment not found");
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, payment.propertyId)) {
      throw new AuthorizationError("You do not have access to this payment");
    }
    if (payment.status === "captured") {
      return { synced: true, status: "captured", receiptNumber: payment.receiptNumber };
    }
    if (payment.provider !== "razorpay" || !payment.providerOrderId) {
      throw new BusinessRuleError("Only pending Razorpay orders can be synced");
    }

    const gateway = getPaymentGatewayAdapter("razorpay");
    if (!(gateway instanceof RazorpayGatewayAdapter)) {
      throw new BusinessRuleError("Razorpay credentials are not configured");
    }

    const remote = await gateway.fetchOrderPayments(payment.providerOrderId);
    if (remote.status === "pending" || !remote.providerPaymentId) {
      return { synced: false, status: "pending", message: "Payment not completed on Razorpay yet" };
    }

    const result = await this.paymentRepo.processWebhookEventTx({
      provider: "razorpay",
      eventId: `reconcile_${remote.providerPaymentId}`,
      eventType: remote.status === "captured" ? "payment.captured" : "payment.failed",
      providerOrderId: payment.providerOrderId,
      providerPaymentId: remote.providerPaymentId,
      rawPayload: remote.rawPayload ?? {},
    });

    return { synced: true, ...result };
  }

  async handleWebhook(provider: string, rawBody: string, signatureHeader: string) {
    const gateway = getPaymentGatewayAdapter(provider);
    if (!gateway.verifyWebhookSignature(rawBody, signatureHeader)) {
      throw new AuthenticationError("Invalid webhook signature");
    }

    const parsedJson = JSON.parse(rawBody) as Record<string, unknown>;
    const normalized =
      typeof parsedJson.event === "string" && parsedJson.payload
        ? {
            eventId: String(
              (parsedJson.payload as { payment?: { entity?: { id?: string } } })?.payment?.entity?.id ??
                crypto.randomUUID(),
            ),
            eventType: parsedJson.event === "payment.failed" ? "payment.failed" : "payment.captured",
            providerOrderId: String(
              (parsedJson.payload as { payment?: { entity?: { order_id?: string } } })?.payment?.entity?.order_id ??
                "",
            ),
            providerPaymentId: String(
              (parsedJson.payload as { payment?: { entity?: { id?: string } } })?.payment?.entity?.id ??
                "",
            ),
          }
        : parsedJson;

    const event = paymentWebhookSchema.parse(normalized);

    return this.paymentRepo.processWebhookEventTx({
      provider,
      eventId: event.eventId,
      eventType: event.eventType,
      providerOrderId: event.providerOrderId,
      providerPaymentId: event.providerPaymentId,
      rawPayload: parsedJson,
    });
  }

  async recordOfflinePayment(ctx: AuthContext, input: RecordOfflinePaymentInput) {
    const stay = await this.paymentRepo.findStay(ctx.organizationId, input.stayId);
    if (!stay) throw new NotFoundError("Stay not found");
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, stay.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    if (toPaise(input.amount) <= 0) {
      throw new BusinessRuleError("Payment amount must be greater than zero");
    }

    const created = await this.paymentRepo.recordOfflinePaymentTx({
      organizationId: ctx.organizationId,
      propertyId: stay.propertyId,
      stayId: stay.id,
      mode: input.mode,
      amount: input.amount,
      accountType: input.accountType,
      proofS3Key: input.proofS3Key,
      autoApprove: input.autoApprove,
      actorId: ctx.userId,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: stay.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "payment.offline_recorded",
      entityType: "payment",
      entityId: created.id,
      afterSummary: { amount: input.amount, mode: input.mode, status: created.status },
    });

    return created;
  }

  async approveOfflinePayment(ctx: AuthContext, paymentId: string) {
    const approved = await this.paymentRepo.approveOfflinePaymentTx(
      ctx.organizationId,
      paymentId,
      ctx.userId,
    );

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: approved.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "payment.approved",
      entityType: "payment",
      entityId: approved.id,
      afterSummary: { amount: approved.amount, receiptNumber: approved.receiptNumber },
    });

    return approved;
  }
}
