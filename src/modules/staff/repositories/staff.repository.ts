import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { staffMemberships, users } from "@/infrastructure/database/schema";

export interface StaffMemberRecord {
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  propertyScopeType: string;
  propertyIds: string[];
  status: string;
  revokedAt: Date | null;
  createdAt: Date;
}

export class StaffRepository {
  async list(input: {
    organizationId: string;
    page: number;
    limit: number;
  }): Promise<{ items: StaffMemberRecord[]; total: number }> {
    const db = getDb();
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select({
          userId: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          role: staffMemberships.role,
          propertyScopeType: staffMemberships.propertyScopeType,
          propertyIds: staffMemberships.propertyIds,
          status: users.status,
          revokedAt: staffMemberships.revokedAt,
          createdAt: staffMemberships.createdAt,
        })
        .from(staffMemberships)
        .innerJoin(users, eq(staffMemberships.userId, users.id))
        .where(eq(staffMemberships.organizationId, input.organizationId))
        .orderBy(desc(staffMemberships.createdAt))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(staffMemberships)
        .where(eq(staffMemberships.organizationId, input.organizationId)),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async findByEmailInOrg(organizationId: string, email: string) {
    const db = getDb();
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.organizationId, organizationId), eq(users.email, email)))
      .limit(1);
    return rows[0] ?? null;
  }

  async createStaff(input: {
    organizationId: string;
    fullName: string;
    email: string;
    phone?: string;
    passwordHash: string;
    role: string;
    propertyScopeType: "all" | "selected";
    propertyIds: string[];
  }): Promise<{ userId: string }> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          organizationId: input.organizationId,
          fullName: input.fullName,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash: input.passwordHash,
          status: "active",
        })
        .returning({ id: users.id });

      if (!user) throw new Error("Failed to create staff user");

      await tx.insert(staffMemberships).values({
        organizationId: input.organizationId,
        userId: user.id,
        role: input.role,
        propertyScopeType: input.propertyScopeType,
        propertyIds: input.propertyIds,
      });

      return { userId: user.id };
    });
  }

  async updateScope(input: {
    organizationId: string;
    userId: string;
    role: string;
    propertyScopeType: "all" | "selected";
    propertyIds: string[];
  }): Promise<boolean> {
    const db = getDb();
    const updated = await db
      .update(staffMemberships)
      .set({
        role: input.role,
        propertyScopeType: input.propertyScopeType,
        propertyIds: input.propertyIds,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(staffMemberships.organizationId, input.organizationId),
          eq(staffMemberships.userId, input.userId),
        ),
      )
      .returning({ id: staffMemberships.id });

    return updated.length > 0;
  }

  async revoke(organizationId: string, userId: string): Promise<boolean> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const updated = await tx
        .update(staffMemberships)
        .set({ revokedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(staffMemberships.organizationId, organizationId),
            eq(staffMemberships.userId, userId),
          ),
        )
        .returning({ id: staffMemberships.id });

      if (updated.length === 0) return false;

      await tx
        .update(users)
        .set({ status: "revoked", updatedAt: new Date() })
        .where(and(eq(users.organizationId, organizationId), eq(users.id, userId)));

      return true;
    });
  }
}
