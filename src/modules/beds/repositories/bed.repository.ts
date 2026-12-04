import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { beds, rooms } from "@/infrastructure/database/schema";

export interface BedRecord {
  id: string;
  organizationId: string;
  propertyId: string;
  roomId: string;
  bedCode: string;
  status: string;
  isSellable: boolean;
  monthlyRate: string;
  currency: string;
}

export interface OccupancySummary {
  totalPhysicalCapacity: number;
  totalBeds: number;
  sellableBeds: number;
  vacantSellable: number;
  occupied: number;
  reserved: number;
  cleaning: number;
  maintenance: number;
}

export class BedRepository {
  async list(input: {
    organizationId: string;
    propertyId: string;
    status?: string;
    isSellable?: boolean;
    roomId?: string;
    page: number;
    limit: number;
  }): Promise<{ items: BedRecord[]; total: number }> {
    const db = getDb();
    const conditions = [
      eq(beds.organizationId, input.organizationId),
      eq(beds.propertyId, input.propertyId),
    ];
    if (input.status) conditions.push(eq(beds.status, input.status));
    if (input.isSellable !== undefined) conditions.push(eq(beds.isSellable, input.isSellable));
    if (input.roomId) conditions.push(eq(beds.roomId, input.roomId));

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(beds)
        .where(where)
        .orderBy(asc(beds.bedCode))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(beds)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async getOccupancySummary(organizationId: string, propertyId: string): Promise<OccupancySummary> {
    const db = getDb();
    const [capRow] = await db
      .select({
        totalPhysicalCapacity: sql<number>`coalesce(sum(${rooms.physicalCapacity}), 0)::int`,
      })
      .from(rooms)
      .where(and(eq(rooms.organizationId, organizationId), eq(rooms.propertyId, propertyId)));

    const [bedStats] = await db
      .select({
        totalBeds: sql<number>`count(*)::int`,
        sellableBeds: sql<number>`count(*) filter (where ${beds.isSellable} = true)::int`,
        vacantSellable: sql<number>`count(*) filter (where ${beds.status} = 'vacant' and ${beds.isSellable} = true)::int`,
        occupied: sql<number>`count(*) filter (where ${beds.status} = 'occupied')::int`,
        reserved: sql<number>`count(*) filter (where ${beds.status} = 'reserved')::int`,
        cleaning: sql<number>`count(*) filter (where ${beds.status} = 'cleaning')::int`,
        maintenance: sql<number>`count(*) filter (where ${beds.status} = 'maintenance')::int`,
      })
      .from(beds)
      .where(and(eq(beds.organizationId, organizationId), eq(beds.propertyId, propertyId)));

    return {
      totalPhysicalCapacity: capRow?.totalPhysicalCapacity ?? 0,
      totalBeds: bedStats?.totalBeds ?? 0,
      sellableBeds: bedStats?.sellableBeds ?? 0,
      vacantSellable: bedStats?.vacantSellable ?? 0,
      occupied: bedStats?.occupied ?? 0,
      reserved: bedStats?.reserved ?? 0,
      cleaning: bedStats?.cleaning ?? 0,
      maintenance: bedStats?.maintenance ?? 0,
    };
  }

  async findRoom(organizationId: string, propertyId: string, roomId: string) {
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

  async findByCode(organizationId: string, propertyId: string, bedCode: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(beds)
      .where(
        and(
          eq(beds.organizationId, organizationId),
          eq(beds.propertyId, propertyId),
          eq(beds.bedCode, bedCode),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async findById(organizationId: string, bedId: string): Promise<BedRecord | null> {
    const db = getDb();
    const rows = await db
      .select()
      .from(beds)
      .where(and(eq(beds.organizationId, organizationId), eq(beds.id, bedId)))
      .limit(1);
    return rows[0] ?? null;
  }

  async create(input: {
    organizationId: string;
    propertyId: string;
    roomId: string;
    bedCode: string;
    monthlyRate: string;
    isSellable: boolean;
  }): Promise<BedRecord> {
    const db = getDb();
    const [created] = await db
      .insert(beds)
      .values({
        organizationId: input.organizationId,
        propertyId: input.propertyId,
        roomId: input.roomId,
        bedCode: input.bedCode,
        monthlyRate: input.monthlyRate,
        isSellable: input.isSellable,
        status: "vacant",
      })
      .returning();
    if (!created) throw new Error("Failed to create bed");
    return created;
  }

  async updateStatus(input: {
    organizationId: string;
    bedId: string;
    status: string;
    isSellable: boolean;
  }): Promise<BedRecord | null> {
    const db = getDb();
    const [updated] = await db
      .update(beds)
      .set({
        status: input.status,
        isSellable: input.isSellable,
        updatedAt: new Date(),
      })
      .where(and(eq(beds.organizationId, input.organizationId), eq(beds.id, input.bedId)))
      .returning();
    return updated ?? null;
  }
}
