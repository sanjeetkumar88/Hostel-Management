import { z } from "zod";

export const createCheckoutNoticeSchema = z
  .object({
    noticeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
    plannedExitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format").optional(),
  })
  .strict();

export const settleCheckoutSchema = z
  .object({
    damageDeducted: z
      .string()
      .regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount")
      .default("0.00"),
    refundAmount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount"),
    refundMode: z.enum(["upi_transfer", "bank_transfer", "cash"]),
    actualExitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  })
  .strict();

export type CreateCheckoutNoticeInput = z.infer<typeof createCheckoutNoticeSchema>;
export type SettleCheckoutInput = z.infer<typeof settleCheckoutSchema>;
