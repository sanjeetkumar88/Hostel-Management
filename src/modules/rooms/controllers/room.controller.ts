import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse, paginatedResponse } from "@/shared/response/api-response";
import { RoomService } from "../services/room.service";
import {
  createRoomSchema,
  createRoomTypeSchema,
  listRoomsQuerySchema,
} from "../validators/room.validator";

export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  listRoomTypes = async (_req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("rooms:read");
      const items = await this.roomService.listRoomTypes(ctx, propertyId);
      return okResponse(items);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  createRoomType = async (req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("rooms:write");
      const body = createRoomTypeSchema.parse(await req.json());
      const created = await this.roomService.createRoomType(ctx, propertyId, body);
      return okResponse(created, "Room type created successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  listRooms = async (req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("rooms:read");
      const query = listRoomsQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total } = await this.roomService.listRooms(ctx, propertyId, query);
      return paginatedResponse(items, {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      });
    } catch (error) {
      return handleRouteError(error);
    }
  };

  createRoom = async (req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("rooms:write");
      const body = createRoomSchema.parse(await req.json());
      const created = await this.roomService.createRoom(ctx, propertyId, body);
      return okResponse(created, "Room created successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
