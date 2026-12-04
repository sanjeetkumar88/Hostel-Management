import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, ConflictError, NotFoundError } from "@/shared/errors/app-error";
import { RoomRepository } from "../repositories/room.repository";
import type {
  CreateRoomInput,
  CreateRoomTypeInput,
  ListRoomsQuery,
} from "../validators/room.validator";

export class RoomService {
  constructor(private readonly roomRepo: RoomRepository) {}

  async listRoomTypes(ctx: AuthContext, propertyId: string) {
    this.assertPropertyAccess(ctx, propertyId);
    return this.roomRepo.listRoomTypes(ctx.organizationId, propertyId);
  }

  async createRoomType(ctx: AuthContext, propertyId: string, input: CreateRoomTypeInput) {
    this.assertPropertyAccess(ctx, propertyId);
    const existing = await this.roomRepo.findRoomTypeByName(
      ctx.organizationId,
      propertyId,
      input.name,
    );
    if (existing) {
      throw new ConflictError("DUPLICATE_RESOURCE", `Room type '${input.name}' already exists`);
    }

    return this.roomRepo.createRoomType({
      organizationId: ctx.organizationId,
      propertyId,
      ...input,
    });
  }

  async listRooms(ctx: AuthContext, propertyId: string, query: ListRoomsQuery) {
    this.assertPropertyAccess(ctx, propertyId);
    return this.roomRepo.listRooms({
      organizationId: ctx.organizationId,
      propertyId,
      floorId: query.floorId,
      page: query.page,
      limit: query.limit,
    });
  }

  async createRoom(ctx: AuthContext, propertyId: string, input: CreateRoomInput) {
    this.assertPropertyAccess(ctx, propertyId);

    const floor = await this.roomRepo.findFloor(ctx.organizationId, propertyId, input.floorId);
    if (!floor) {
      throw new NotFoundError("Floor not found in this property");
    }

    const existing = await this.roomRepo.findRoomByNumber(
      ctx.organizationId,
      propertyId,
      input.roomNumber,
    );
    if (existing) {
      throw new ConflictError(
        "DUPLICATE_RESOURCE",
        `Room '${input.roomNumber}' already exists in this property`,
      );
    }

    const created = await this.roomRepo.createRoom({
      organizationId: ctx.organizationId,
      propertyId,
      ...input,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "room.created",
      entityType: "room",
      entityId: created.id,
      afterSummary: { roomNumber: created.roomNumber, physicalCapacity: created.physicalCapacity },
    });

    return created;
  }

  private assertPropertyAccess(ctx: AuthContext, propertyId: string) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }
  }
}
