import { getPaymentGatewayAdapter } from "@/infrastructure/payment-gateway/gateway.adapter";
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

    return this.paymentRepo.createPendingOnlinePayment({
      organizationId: ctx.organizationId,
      propertyId: stay.propertyId,
      stayId: stay.id,
      mode: input.mode,
      amount: input.amount,
      provider: order.provider,
      providerOrderId: order.providerOrderId,
    });
  }

  async handleWebhook(provider: string, rawBody: string, signatureHeader: string) {
    const gateway = getPaymentGatewayAdapter(provider);
    if (!gateway.verifyWebhookSignature(rawBody, signatureHeader)) {
      throw new AuthenticationError("Invalid webhook signature");
    }

    const parsedJson = JSON.parse(rawBody) as Record<string, unknown>;
    const event = paymentWebhookSchema.parse(parsedJson);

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
