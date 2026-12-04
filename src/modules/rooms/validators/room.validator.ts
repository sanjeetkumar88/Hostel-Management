import { z } from "zod";

export const createRoomTypeSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    defaultCapacity: z.number().int().min(1).max(20),
    baseMonthlyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount"),
    amenities: z.array(z.string().trim().min(1).max(60)).default([]),
  })
  .strict();

export const listRoomsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  floorId: z.string().uuid().optional(),
});

export const createRoomSchema = z
  .object({
    floorId: z.string().uuid(),
    blockId: z.string().uuid().optional(),
    roomTypeId: z.string().uuid().optional(),
    roomNumber: z.string().trim().min(1).max(48),
    physicalCapacity: z.number().int().min(1).max(20),
    baseMonthlyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount"),
  })
  .strict();

export type CreateRoomTypeInput = z.infer<typeof createRoomTypeSchema>;
export type ListRoomsQuery = z.infer<typeof listRoomsQuerySchema>;
export type CreateRoomInput = z.infer<typeof createRoomSchema>;
