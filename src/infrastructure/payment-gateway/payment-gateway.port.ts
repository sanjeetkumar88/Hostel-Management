export interface CreateOrderInput {
  amountPaise: number;
  currency: "INR";
  receiptRef: string;
}

export interface GatewayOrderResult {
  provider: string;
  providerOrderId: string;
  keyId?: string;
  amountPaise?: number;
  currency?: "INR";
}

export interface PaymentGatewayPort {
  readonly providerName: string;
  createOrder(input: CreateOrderInput): Promise<GatewayOrderResult>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string): boolean;
}
