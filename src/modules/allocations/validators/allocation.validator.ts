import { z } from "zod";

export const listAllocationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  propertyId: z.string().uuid().optional(),
});

export const createAllocationSchema = z
  .object({
    propertyId: z.string().uuid(),
    residentId: z.string().uuid(),
    bedId: z.string().uuid(),
    mode: z.enum(["reserve", "assign"]).default("reserve"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
    agreedMonthlyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount"),
    securityDepositAgreed: z
      .string()
      .regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount")
      .default("0.00"),
    holdHours: z.number().int().min(1).max(168).default(48),
  })
  .strict();

export const transferAllocationSchema = z
  .object({
    targetBedId: z.string().uuid(),
    effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
    newMonthlyRate: z
      .string()
      .regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount")
      .optional(),
    reason: z.string().trim().min(3).max(300),
  })
  .strict();

export const checkInStaySchema = z
  .object({
    checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
    keysIssued: z.boolean().default(true),
    rulesAcknowledged: z.boolean().refine((v) => v === true, {
      message: "Resident must acknowledge hostel rules at check-in",
    }),
  })
  .strict();

export type ListAllocationsQuery = z.infer<typeof listAllocationsQuerySchema>;
export type CreateAllocationInput = z.infer<typeof createAllocationSchema>;
export type TransferAllocationInput = z.infer<typeof transferAllocationSchema>;
export type CheckInStayInput = z.infer<typeof checkInStaySchema>;
