import { z } from "zod";

export const listResidentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  propertyId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional(),
});

export const createResidentSchema = z
  .object({
    propertyId: z.string().uuid(),
    fullName: z.string().trim().min(2).max(160),
    phone: z.string().trim().min(10).max(20),
    email: z.string().trim().email().max(255).toLowerCase().optional(),
    emergencyContactName: z.string().trim().min(2).max(160),
    emergencyContactPhone: z.string().trim().min(10).max(20),
  })
  .strict();

export const registerDocumentSchema = z
  .object({
    docType: z.enum(["id_proof", "agreement", "other"]),
    s3Key: z.string().trim().min(5).max(500),
    verificationStatus: z.enum(["pending", "verified", "rejected"]).default("pending"),
    fileSizeBytes: z
      .number()
      .int()
      .positive()
      .max(5 * 1024 * 1024, "Document must be 5 MB or smaller")
      .optional(),
    mimeType: z
      .enum(["application/pdf", "image/jpeg", "image/png"])
      .optional(),
  })
  .strict();

export type ListResidentsQuery = z.infer<typeof listResidentsQuerySchema>;
export type CreateResidentInput = z.infer<typeof createResidentSchema>;
export type RegisterDocumentInput = z.infer<typeof registerDocumentSchema>;
