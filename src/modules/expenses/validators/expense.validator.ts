import { z } from "zod";

export const listExpensesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  propertyId: z.string().uuid().optional(),
});

export const createExpenseSchema = z
  .object({
    propertyId: z.string().uuid(),
    category: z.string().trim().min(2).max(64),
    vendorName: z.string().trim().min(2).max(160),
    amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount"),
    expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
    receiptS3Key: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export type ListExpensesQuery = z.infer<typeof listExpensesQuerySchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
