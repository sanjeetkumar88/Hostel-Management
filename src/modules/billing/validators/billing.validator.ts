import { z } from "zod";

export const runBillingCycleSchema = z
  .object({
    propertyId: z.string().uuid(),
    billingCycle: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
    discountPaise: z.number().int().min(0).default(0),
    lateFeePaise: z.number().int().min(0).default(0),
  })
  .strict();

export const listInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  propertyId: z.string().uuid().optional(),
  status: z.enum(["issued", "partially_paid", "paid", "voided"]).optional(),
});

export type RunBillingCycleInput = z.infer<typeof runBillingCycleSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
