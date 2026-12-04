import { z } from "zod";

export const staffRoleSchema = z.enum([
  "owner",
  "hostel_admin",
  "warden",
  "accountant",
  "maintenance",
]);

export const listStaffQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const inviteStaffSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160),
    email: z.string().trim().email().max(255).toLowerCase(),
    phone: z.string().trim().min(10).max(20).optional(),
    temporaryPassword: z.string().min(8).max(128),
    role: staffRoleSchema,
    propertyScopeType: z.enum(["all", "selected"]).default("selected"),
    propertyIds: z.array(z.string().uuid()).default([]),
  })
  .strict();

export const updateStaffScopeSchema = z
  .object({
    role: staffRoleSchema,
    propertyScopeType: z.enum(["all", "selected"]),
    propertyIds: z.array(z.string().uuid()).default([]),
  })
  .strict();

export type ListStaffQuery = z.infer<typeof listStaffQuerySchema>;
export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;
export type UpdateStaffScopeInput = z.infer<typeof updateStaffScopeSchema>;
