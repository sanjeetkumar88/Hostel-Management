import { z } from "zod";

export const bedStatusSchema = z
  .enum(["vacant", "occupied", "reserved", "cleaning", "maintenance", "repair"])
  .transform((val) => (val === "repair" ? "maintenance" : val));

export const listBedsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: bedStatusSchema.optional(),
  isSellable: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  roomId: z.string().uuid().optional(),
});

export const createBedSchema = z
  .object({
    roomId: z.string().uuid(),
    bedCode: z.string().trim().min(1).max(48),
    monthlyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount"),
    isSellable: z.boolean().default(true),
  })
  .strict();

export const updateBedStatusSchema = z
  .object({
    status: z
      .enum(["vacant", "cleaning", "maintenance", "repair"])
      .transform((val) => (val === "repair" ? "maintenance" : val)),
    isSellable: z.boolean().optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export type BedStatus = "vacant" | "occupied" | "reserved" | "cleaning" | "maintenance";
export type ListBedsQuery = z.infer<typeof listBedsQuerySchema>;
export type CreateBedInput = z.infer<typeof createBedSchema>;
export type UpdateBedStatusInput = z.infer<typeof updateBedStatusSchema>;
