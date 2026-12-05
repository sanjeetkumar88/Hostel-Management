import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import {
  organizations,
  platformAdmins,
  staffMemberships,
  users,
} from "@/infrastructure/database/schema";
import type { Role } from "@/shared/auth/permissions";

export interface UserWithMembership {
  userId: string;
  organizationId: string;
  email: string;
  fullName: string;
  passwordHash: string;
  userStatus: string;
  role: Role;
  propertyScopeType: "all" | "selected";
  propertyIds: string[];
  revokedAt: Date | null;
}

export class AuthRepository {
  async createOrganizationWithOwner(input: {
    organizationName: string;
    mode: string;
    fullName: string;
    email: string;
    phone?: string;
    passwordHash: string;
  }): Promise<{ organizationId: string; userId: string }> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [org] = await tx
        .insert(organizations)
        .values({
          name: input.organizationName,
          mode: input.mode,
        })
        .returning({ id: organizations.id });

      if (!org) {
        throw new Error("Failed to create organization");
      }

      const [user] = await tx
        .insert(users)
        .values({
          organizationId: org.id,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash: input.passwordHash,
          fullName: input.fullName,
          status: "active",
        })
        .returning({ id: users.id });

      if (!user) {
        throw new Error("Failed to create owner user");
      }

      await tx.insert(staffMemberships).values({
        organizationId: org.id,
        userId: user.id,
        role: "owner",
        propertyScopeType: "all",
        propertyIds: [],
      });

      return { organizationId: org.id, userId: user.id };
    });
  }

  async findPlatformAdminByEmail(email: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(platformAdmins)
      .where(eq(platformAdmins.email, email))
      .limit(1);
    return rows[0] ?? null;
  }

  async findPlatformAdminById(id: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(platformAdmins)
      .where(eq(platformAdmins.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async findUserByEmail(email: string): Promise<UserWithMembership | null> {
    const db = getDb();
    const rows = await db
      .select({
        userId: users.id,
        organizationId: users.organizationId,
        email: users.email,
        fullName: users.fullName,
        passwordHash: users.passwordHash,
        userStatus: users.status,
        role: staffMemberships.role,
        propertyScopeType: staffMemberships.propertyScopeType,
        propertyIds: staffMemberships.propertyIds,
        revokedAt: staffMemberships.revokedAt,
      })
      .from(users)
      .innerJoin(
        staffMemberships,
        and(
          eq(staffMemberships.userId, users.id),
          eq(staffMemberships.organizationId, users.organizationId),
        ),
      )
      .where(and(eq(users.email, email), isNull(staffMemberships.revokedAt)))
      .limit(2);

    const row = rows[0];
    if (!row) return null;

    return {
      ...row,
      role: row.role as Role,
      propertyScopeType: row.propertyScopeType as "all" | "selected",
    };
  }

  async findActiveUserById(
    organizationId: string,
    userId: string,
  ): Promise<UserWithMembership | null> {
    const db = getDb();
    const rows = await db
      .select({
        userId: users.id,
        organizationId: users.organizationId,
        email: users.email,
        fullName: users.fullName,
        passwordHash: users.passwordHash,
        userStatus: users.status,
        role: staffMemberships.role,
        propertyScopeType: staffMemberships.propertyScopeType,
        propertyIds: staffMemberships.propertyIds,
        revokedAt: staffMemberships.revokedAt,
      })
      .from(users)
      .innerJoin(
        staffMemberships,
        and(
          eq(staffMemberships.userId, users.id),
          eq(staffMemberships.organizationId, users.organizationId),
        ),
      )
      .where(
        and(
          eq(users.organizationId, organizationId),
          eq(users.id, userId),
          isNull(staffMemberships.revokedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    return {
      ...row,
      role: row.role as Role,
      propertyScopeType: row.propertyScopeType as "all" | "selected",
    };
  }
}
