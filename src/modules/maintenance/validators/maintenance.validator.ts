import { z } from "zod";

export const listTicketsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  propertyId: z.string().uuid().optional(),
  status: z
    .enum(["open", "assigned", "in_progress", "resolved", "closed", "reopened"])
    .optional(),
});

export const createTicketSchema = z
  .object({
    propertyId: z.string().uuid(),
    roomId: z.string().uuid().optional(),
    residentId: z.string().uuid().optional(),
    category: z.string().trim().min(2).max(64),
    description: z.string().trim().min(5).max(1000),
    photoS3Key: z.string().trim().max(500).optional(),
    priority: z.enum(["low", "medium", "high", "emergency"]).default("medium"),
  })
  .strict();

export const updateTicketSchema = z
  .object({
    status: z
      .enum(["open", "assigned", "in_progress", "resolved", "closed", "reopened"])
      .optional(),
    priority: z.enum(["low", "medium", "high", "emergency"]).optional(),
    assignedTo: z.string().uuid().nullable().optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
