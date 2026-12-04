import { z } from "zod";

export const listPropertiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  includeArchived: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export const createPropertySchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    code: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/, "Code must be alphanumeric with _ or -")
      .toUpperCase(),
    address: z.string().trim().min(5).max(500),
    noticePeriodDays: z.number().int().min(0).max(180).default(30),
  })
  .strict();

export const createBuildingSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    sortOrder: z.number().int().min(0).default(0),
  })
  .strict();

export const createFloorSchema = z
  .object({
    buildingId: z.string().uuid(),
    name: z.string().trim().min(1).max(80),
    sortOrder: z.number().int().min(0).default(0),
  })
  .strict();

export const createBlockSchema = z
  .object({
    buildingId: z.string().uuid(),
    name: z.string().trim().min(1).max(120),
    sortOrder: z.number().int().min(0).default(0),
  })
  .strict();

export type ListPropertiesQuery = z.infer<typeof listPropertiesQuerySchema>;
export type CreatePropertyInput = z.infer<typeof createPropertySchema>;
export type CreateBuildingInput = z.infer<typeof createBuildingSchema>;
export type CreateFloorInput = z.infer<typeof createFloorSchema>;
export type CreateBlockInput = z.infer<typeof createBlockSchema>;
