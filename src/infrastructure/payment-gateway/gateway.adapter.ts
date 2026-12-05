import crypto from "node:crypto";
import { RazorpayGatewayAdapter } from "./razorpay.adapter";
import type {
  CreateOrderInput,
  GatewayOrderResult,
  PaymentGatewayPort,
} from "./payment-gateway.port";

export class HmacGatewayAdapter implements PaymentGatewayPort {
  constructor(
    public readonly providerName: string,
    private readonly webhookSecret: string,
  ) {}

  async createOrder(input: CreateOrderInput): Promise<GatewayOrderResult> {
    return {
      provider: this.providerName,
      providerOrderId: `ord_${this.providerName}_${crypto.randomUUID().slice(0, 12)}_${input.receiptRef}`,
    };
  }

  verifyWebhookSignature(rawBody: string, signatureHeader: string): boolean {
    if (!signatureHeader || !this.webhookSecret) return false;
    const expected = crypto
      .createHmac("sha256", this.webhookSecret)
      .update(rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signatureHeader);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }
}

export function getPaymentGatewayAdapter(provider = process.env.PAYMENT_PROVIDER ?? "mock"): PaymentGatewayPort {
  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET ?? "";
  if ((provider === "razorpay" || provider === "mock") && keyId && keySecret) {
    return new RazorpayGatewayAdapter(keyId, keySecret, process.env.RAZORPAY_WEBHOOK_SECRET);
  }

  const secret = process.env.PAYMENT_WEBHOOK_SECRET ?? "dev-webhook-secret-change-in-prod";
  return new HmacGatewayAdapter(provider, secret);
}
