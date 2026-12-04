import { z } from "zod";

export const updateOrganizationSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    mode: z.enum(["pg", "private_hostel", "college", "school", "enterprise"]).optional(),
    timezone: z.string().trim().min(3).max(64).optional(),
  })
  .strict();

export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
