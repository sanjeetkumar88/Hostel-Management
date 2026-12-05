import crypto from "node:crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AuthenticationError } from "@/shared/errors/app-error";
import { PaymentService } from "../services/payment.service";
import type { PaymentRepository } from "../repositories/payment.repository";

vi.mock("@/modules/audit", () => ({
  auditService: {
    record: vi.fn().mockResolvedValue(undefined),
  },
}));

describe("PaymentService webhook security & deduplication", () => {
  let mockRepo: Partial<PaymentRepository>;
  let service: PaymentService;

  beforeEach(() => {
    process.env.PAYMENT_WEBHOOK_SECRET = "test-webhook-secret";
    mockRepo = {
      processWebhookEventTx: vi.fn(),
    };
    service = new PaymentService(mockRepo as PaymentRepository);
  });

  it("rejects webhook with invalid HMAC signature before parsing payload", async () => {
    await expect(
      service.handleWebhook("mock", '{"eventId":"evt-1"}', "invalid-sig"),
    ).rejects.toBeInstanceOf(AuthenticationError);
    expect(mockRepo.processWebhookEventTx).not.toHaveBeenCalled();
  });

  it("processes valid signed webhook and handles duplicate callbacks idempotently", async () => {
    const rawBody = JSON.stringify({
      eventId: "evt-123",
      eventType: "payment.captured",
      providerOrderId: "ord-1",
      providerPaymentId: "pay-1",
    });
    const sig = crypto
      .createHmac("sha256", "test-webhook-secret")
      .update(rawBody)
      .digest("hex");

    vi.mocked(mockRepo.processWebhookEventTx!).mockResolvedValueOnce({
      duplicate: false,
      paymentId: "p-1",
      status: "captured",
    });

    const first = await service.handleWebhook("mock", rawBody, sig);
    expect(first.duplicate).toBe(false);
    expect(first.status).toBe("captured");

    vi.mocked(mockRepo.processWebhookEventTx!).mockResolvedValueOnce({
      duplicate: true,
      paymentId: "p-1",
    });

    const second = await service.handleWebhook("mock", rawBody, sig);
    expect(second.duplicate).toBe(true);
  });
});
