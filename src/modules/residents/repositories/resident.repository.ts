import { and, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { residentDocuments, residents } from "@/infrastructure/database/schema";

export class ResidentRepository {
  async list(input: {
    organizationId: string;
    propertyScopeType: "all" | "selected";
    authorizedPropertyIds: string[];
    propertyId?: string;
    search?: string;
    page: number;
    limit: number;
  }) {
    const db = getDb();
    const conditions = [
      eq(residents.organizationId, input.organizationId),
      isNull(residents.archivedAt),
    ];

    if (input.propertyId) {
      conditions.push(eq(residents.propertyId, input.propertyId));
    } else if (input.propertyScopeType === "selected") {
      if (input.authorizedPropertyIds.length === 0) return { items: [], total: 0 };
      conditions.push(inArray(residents.propertyId, input.authorizedPropertyIds));
    }

    if (input.search) {
      const pattern = `%${input.search}%`;
      conditions.push(
        or(
          ilike(residents.fullName, pattern),
          ilike(residents.phone, pattern),
          ilike(residents.email, pattern),
        )!,
      );
    }

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(residents)
        .where(where)
        .orderBy(desc(residents.createdAt))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(residents)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async findByPhone(organizationId: string, propertyId: string, phone: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(residents)
      .where(
        and(
          eq(residents.organizationId, organizationId),
          eq(residents.propertyId, propertyId),
          eq(residents.phone, phone),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async findById(organizationId: string, residentId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(residents)
      .where(and(eq(residents.organizationId, organizationId), eq(residents.id, residentId)))
      .limit(1);
    return rows[0] ?? null;
  }

  async create(input: {
    organizationId: string;
    propertyId: string;
    fullName: string;
    phone: string;
    email?: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  }) {
    const db = getDb();
    const [created] = await db
      .insert(residents)
      .values({
        organizationId: input.organizationId,
        propertyId: input.propertyId,
        fullName: input.fullName,
        phone: input.phone,
        email: input.email ?? null,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
      })
      .returning();
    if (!created) throw new Error("Failed to create resident");
    return created;
  }

  async addDocument(input: {
    organizationId: string;
    residentId: string;
    docType: string;
    s3Key: string;
    verificationStatus: string;
  }) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [created] = await tx.insert(residentDocuments).values(input).returning();
      if (!created) throw new Error("Failed to register resident document");

      if (input.verificationStatus === "verified" || input.verificationStatus === "rejected") {
        await tx
          .update(residents)
          .set({ kycStatus: input.verificationStatus, updatedAt: new Date() })
          .where(
            and(
              eq(residents.organizationId, input.organizationId),
              eq(residents.id, input.residentId),
            ),
          );
      }

      return created;
    });
  }
}
