import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { blocks, buildings, floors, properties } from "@/infrastructure/database/schema";

export interface PropertyRecord {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  address: string;
  noticePeriodDays: number;
  archivedAt: Date | null;
  createdAt: Date;
}

export class PropertyRepository {
  async list(input: {
    organizationId: string;
    propertyScopeType: "all" | "selected";
    authorizedPropertyIds: string[];
    includeArchived: boolean;
    page: number;
    limit: number;
  }): Promise<{ items: PropertyRecord[]; total: number }> {
    const db = getDb();
    const conditions = [eq(properties.organizationId, input.organizationId)];

    if (!input.includeArchived) {
      conditions.push(isNull(properties.archivedAt));
    }
    if (input.propertyScopeType === "selected") {
      if (input.authorizedPropertyIds.length === 0) {
        return { items: [], total: 0 };
      }
      conditions.push(inArray(properties.id, input.authorizedPropertyIds));
    }

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(properties)
        .where(where)
        .orderBy(desc(properties.createdAt))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(properties)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async findById(organizationId: string, propertyId: string): Promise<PropertyRecord | null> {
    const db = getDb();
    const rows = await db
      .select()
      .from(properties)
      .where(and(eq(properties.organizationId, organizationId), eq(properties.id, propertyId)))
      .limit(1);
    return rows[0] ?? null;
  }

  async findByCode(organizationId: string, code: string): Promise<PropertyRecord | null> {
    const db = getDb();
    const rows = await db
      .select()
      .from(properties)
      .where(and(eq(properties.organizationId, organizationId), eq(properties.code, code)))
      .limit(1);
    return rows[0] ?? null;
  }

  async create(input: {
    organizationId: string;
    name: string;
    code: string;
    address: string;
    noticePeriodDays: number;
  }): Promise<PropertyRecord> {
    const db = getDb();
    const [created] = await db
      .insert(properties)
      .values({
        organizationId: input.organizationId,
        name: input.name,
        code: input.code,
        address: input.address,
        noticePeriodDays: input.noticePeriodDays,
      })
      .returning();

    if (!created) throw new Error("Failed to insert property");
    return created;
  }

  async archive(organizationId: string, propertyId: string): Promise<PropertyRecord | null> {
    const db = getDb();
    const [updated] = await db
      .update(properties)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(properties.organizationId, organizationId),
          eq(properties.id, propertyId),
          isNull(properties.archivedAt),
        ),
      )
      .returning();
    return updated ?? null;
  }

  async createBuilding(input: {
    organizationId: string;
    propertyId: string;
    name: string;
    sortOrder: number;
  }) {
    const db = getDb();
    const [created] = await db.insert(buildings).values(input).returning();
    if (!created) throw new Error("Failed to create building");
    return created;
  }

  async findBuilding(organizationId: string, propertyId: string, buildingId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(buildings)
      .where(
        and(
          eq(buildings.organizationId, organizationId),
          eq(buildings.propertyId, propertyId),
          eq(buildings.id, buildingId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async createFloor(input: {
    organizationId: string;
    propertyId: string;
    buildingId: string;
    name: string;
    sortOrder: number;
  }) {
    const db = getDb();
    const [created] = await db.insert(floors).values(input).returning();
    if (!created) throw new Error("Failed to create floor");
    return created;
  }

  async createBlock(input: {
    organizationId: string;
    propertyId: string;
    buildingId: string;
    name: string;
    sortOrder: number;
  }) {
    const db = getDb();
    const [created] = await db.insert(blocks).values(input).returning();
    if (!created) throw new Error("Failed to create block");
    return created;
  }

  async getHierarchy(organizationId: string, propertyId: string) {
    const db = getDb();
    const [bldgRows, blockRows, floorRows] = await Promise.all([
      db
        .select()
        .from(buildings)
        .where(and(eq(buildings.organizationId, organizationId), eq(buildings.propertyId, propertyId)))
        .orderBy(asc(buildings.sortOrder), asc(buildings.name)),
      db
        .select()
        .from(blocks)
        .where(and(eq(blocks.organizationId, organizationId), eq(blocks.propertyId, propertyId)))
        .orderBy(asc(blocks.sortOrder), asc(blocks.name)),
      db
        .select()
        .from(floors)
        .where(and(eq(floors.organizationId, organizationId), eq(floors.propertyId, propertyId)))
        .orderBy(asc(floors.sortOrder), asc(floors.name)),
    ]);

    return bldgRows.map((b) => ({
      ...b,
      blocks: blockRows.filter((blk) => blk.buildingId === b.id),
      floors: floorRows.filter((f) => f.buildingId === b.id),
    }));
  }
}
