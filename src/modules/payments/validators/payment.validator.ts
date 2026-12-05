import { z } from "zod";

export const listPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  propertyId: z.string().uuid().optional(),
  status: z
    .enum(["pending", "captured", "failed", "reversed", "pending_approval"])
    .optional(),
});

export const initiateOnlinePaymentSchema = z
  .object({
    stayId: z.string().uuid(),
    amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount"),
    mode: z.enum(["upi_online", "card_online", "netbanking"]).default("upi_online"),
  })
  .strict();

export const recordOfflinePaymentSchema = z
  .object({
    stayId: z.string().uuid(),
    amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount"),
    mode: z.enum(["cash", "bank_transfer", "upi_offline"]),
    accountType: z.enum(["receivable", "deposit_liability"]).default("receivable"),
    proofS3Key: z.string().trim().max(500).optional(),
    autoApprove: z.boolean().default(false),
  })
  .strict();

export const paymentWebhookSchema = z.object({
  eventId: z.string().min(1),
  eventType: z.enum(["payment.captured", "payment.failed"]),
  providerOrderId: z.string().min(1),
  providerPaymentId: z.string().min(1),
});

export const verifyOnlinePaymentSchema = z
  .object({
    razorpayOrderId: z.string().min(1),
    razorpayPaymentId: z.string().min(1),
    razorpaySignature: z.string().min(1),
  })
  .strict();

export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
export type InitiateOnlinePaymentInput = z.infer<typeof initiateOnlinePaymentSchema>;
export type RecordOfflinePaymentInput = z.infer<typeof recordOfflinePaymentSchema>;
export type PaymentWebhookInput = z.infer<typeof paymentWebhookSchema>;
export type VerifyOnlinePaymentInput = z.infer<typeof verifyOnlinePaymentSchema>;
