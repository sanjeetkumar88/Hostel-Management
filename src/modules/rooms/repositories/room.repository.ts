import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { floors, rooms, roomTypes } from "@/infrastructure/database/schema";

export class RoomRepository {
  async listRoomTypes(organizationId: string, propertyId: string) {
    const db = getDb();
    return db
      .select()
      .from(roomTypes)
      .where(and(eq(roomTypes.organizationId, organizationId), eq(roomTypes.propertyId, propertyId)))
      .orderBy(asc(roomTypes.name));
  }

  async findRoomTypeByName(organizationId: string, propertyId: string, name: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(roomTypes)
      .where(
        and(
          eq(roomTypes.organizationId, organizationId),
          eq(roomTypes.propertyId, propertyId),
          eq(roomTypes.name, name),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async createRoomType(input: {
    organizationId: string;
    propertyId: string;
    name: string;
    defaultCapacity: number;
    baseMonthlyRate: string;
    amenities: string[];
  }) {
    const db = getDb();
    const [created] = await db.insert(roomTypes).values(input).returning();
    if (!created) throw new Error("Failed to create room type");
    return created;
  }

  async listRooms(input: {
    organizationId: string;
    propertyId: string;
    floorId?: string;
    page: number;
    limit: number;
  }) {
    const db = getDb();
    const conditions = [
      eq(rooms.organizationId, input.organizationId),
      eq(rooms.propertyId, input.propertyId),
    ];
    if (input.floorId) {
      conditions.push(eq(rooms.floorId, input.floorId));
    }

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(rooms)
        .where(where)
        .orderBy(asc(rooms.roomNumber))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(rooms)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async findFloor(organizationId: string, propertyId: string, floorId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(floors)
      .where(
        and(
          eq(floors.organizationId, organizationId),
          eq(floors.propertyId, propertyId),
          eq(floors.id, floorId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async findRoomByNumber(organizationId: string, propertyId: string, roomNumber: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(rooms)
      .where(
        and(
          eq(rooms.organizationId, organizationId),
          eq(rooms.propertyId, propertyId),
          eq(rooms.roomNumber, roomNumber),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async findRoomById(organizationId: string, propertyId: string, roomId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(rooms)
      .where(
        and(
          eq(rooms.organizationId, organizationId),
          eq(rooms.propertyId, propertyId),
          eq(rooms.id, roomId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async createRoom(input: {
    organizationId: string;
    propertyId: string;
    floorId: string;
    blockId?: string;
    roomTypeId?: string;
    roomNumber: string;
    physicalCapacity: number;
    baseMonthlyRate: string;
  }) {
    const db = getDb();
    const [created] = await db
      .insert(rooms)
      .values({
        organizationId: input.organizationId,
        propertyId: input.propertyId,
        floorId: input.floorId,
        blockId: input.blockId ?? null,
        roomTypeId: input.roomTypeId ?? null,
        roomNumber: input.roomNumber,
        physicalCapacity: input.physicalCapacity,
        baseMonthlyRate: input.baseMonthlyRate,
      })
      .returning();
    if (!created) throw new Error("Failed to create room");
    return created;
  }
}
