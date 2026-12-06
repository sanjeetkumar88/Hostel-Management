import { z } from "zod";

export const perStayDiscountSchema = z.object({
  stayId: z.string().uuid(),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid discount amount"),
  reason: z.string().trim().min(2).max(255),
});

export const runBillingCycleSchema = z
  .object({
    propertyId: z.string().uuid(),
    billingCycle: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
    discounts: z.array(perStayDiscountSchema).optional(),
  })
  .strict();

export const applyLateFeesSchema = z
  .object({
    propertyId: z.string().uuid(),
    lateFeeAmount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid late fee amount"),
    asOfDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format")
      .optional(),
  })
  .strict();

export const listInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  propertyId: z.string().uuid().optional(),
  status: z.enum(["issued", "partially_paid", "paid", "overdue", "voided"]).optional(),
});

export type RunBillingCycleInput = z.infer<typeof runBillingCycleSchema>;
export type ApplyLateFeesInput = z.infer<typeof applyLateFeesSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
