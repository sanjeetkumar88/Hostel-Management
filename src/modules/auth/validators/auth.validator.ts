import { z } from "zod";

export const registerSchema = z
  .object({
    organizationName: z.string().trim().min(2).max(160),
    mode: z
      .enum(["pg", "private_hostel", "college", "school", "enterprise"])
      .default("private_hostel"),
    fullName: z.string().trim().min(2).max(160),
    email: z.string().trim().email().max(255).toLowerCase(),
    phone: z.string().trim().min(10).max(20).optional(),
    password: z.string().min(8).max(128),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email().max(255).toLowerCase(),
    password: z.string().min(1).max(128),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
