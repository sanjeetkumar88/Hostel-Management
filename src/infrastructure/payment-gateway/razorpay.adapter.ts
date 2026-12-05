import crypto from "node:crypto";
import { ExternalServiceError } from "@/shared/errors/app-error";
import type {
  CreateOrderInput,
  GatewayOrderResult,
  PaymentGatewayPort,
} from "./payment-gateway.port";

export class RazorpayGatewayAdapter implements PaymentGatewayPort {
  public readonly providerName = "razorpay";

  constructor(
    private readonly keyId: string,
    private readonly keySecret: string,
    private readonly webhookSecret?: string,
  ) {}

  async createOrder(input: CreateOrderInput): Promise<GatewayOrderResult> {
    const authToken = Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64");

    let response: Response;
    try {
      response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: input.amountPaise,
          currency: input.currency,
          receipt: input.receiptRef.slice(0, 40),
        }),
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new ExternalServiceError("Razorpay order request timed out or failed");
    }

    const payload = (await response.json().catch(() => null)) as
      | { id?: string; amount?: number; currency?: "INR"; error?: { description?: string } }
      | null;

    if (!response.ok || !payload?.id) {
      throw new ExternalServiceError(
        payload?.error?.description ?? `Razorpay order creation failed (${response.status})`,
      );
    }

    return {
      provider: this.providerName,
      providerOrderId: payload.id,
      keyId: this.keyId,
      amountPaise: payload.amount ?? input.amountPaise,
      currency: payload.currency ?? input.currency,
    };
  }

  verifyWebhookSignature(rawBody: string, signatureHeader: string): boolean {
    const secret = this.webhookSecret || this.keySecret;
    if (!signatureHeader || !secret) return false;

    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    const sigBuf = Buffer.from(signatureHeader);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }

  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
    if (!orderId || !paymentId || !signature || !this.keySecret) return false;
    const expected = crypto
      .createHmac("sha256", this.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }

  async fetchOrderPayments(providerOrderId: string): Promise<{
    status: "captured" | "failed" | "pending";
    providerPaymentId?: string;
    rawPayload?: Record<string, unknown>;
  }> {
    const authToken = Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64");
    let response: Response;
    try {
      response = await fetch(
        `https://api.razorpay.com/v1/orders/${encodeURIComponent(providerOrderId)}/payments`,
        {
          headers: { Authorization: `Basic ${authToken}` },
          signal: AbortSignal.timeout(8000),
        },
      );
    } catch {
      throw new ExternalServiceError("Razorpay order status check timed out or failed");
    }

    const payload = (await response.json().catch(() => null)) as
      | { items?: Array<{ id: string; status: string }>; error?: { description?: string } }
      | null;

    if (!response.ok || !payload?.items) {
      throw new ExternalServiceError(
        payload?.error?.description ?? `Razorpay status check failed (${response.status})`,
      );
    }

    const captured = payload.items.find((i) => i.status === "captured" || i.status === "authorized");
    if (captured) {
      return {
        status: "captured",
        providerPaymentId: captured.id,
        rawPayload: captured as unknown as Record<string, unknown>,
      };
    }

    const failed = payload.items.find((i) => i.status === "failed");
    if (failed) {
      return {
        status: "failed",
        providerPaymentId: failed.id,
        rawPayload: failed as unknown as Record<string, unknown>,
      };
    }

    return { status: "pending" };
  }
}
