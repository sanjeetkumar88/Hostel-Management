import { hash } from "@node-rs/argon2";
import { desc, eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/infrastructure/database/connection";
import {
  beds,
  organizations,
  properties,
  staffMemberships,
  subscriptions,
  users,
} from "@/infrastructure/database/schema";
import { auditService } from "@/modules/audit";
import { PLAN_LIMITS } from "@/modules/subscriptions";
import { requirePlatformAdmin, type AuthContext } from "@/shared/auth/session-context";
import { ConflictError, NotFoundError } from "@/shared/errors/app-error";
import { handleRouteError, okResponse } from "@/shared/response/api-response";

export const provisionOrganizationSchema = z
  .object({
    organizationName: z.string().trim().min(2).max(160),
    mode: z
      .enum(["pg", "private_hostel", "college", "school", "enterprise"])
      .default("private_hostel"),
    ownerFullName: z.string().trim().min(2).max(160),
    ownerEmail: z.string().trim().email().max(255).toLowerCase(),
    ownerPassword: z.string().min(8).max(128),
    planCode: z.enum(["free", "starter", "professional", "business"]).default("starter"),
  })
  .strict();

export const updateOrganizationPlatformSchema = z
  .object({
    status: z.enum(["active", "grace_period", "suspended"]).optional(),
    planCode: z.enum(["free", "starter", "professional", "business"]).optional(),
  })
  .strict();

export type ProvisionOrganizationInput = z.infer<typeof provisionOrganizationSchema>;
export type UpdateOrganizationPlatformInput = z.infer<typeof updateOrganizationPlatformSchema>;

export class PlatformRepository {
  async listOrganizations() {
    const db = getDb();
    const orgs = await db
      .select({
        id: organizations.id,
        name: organizations.name,
        mode: organizations.mode,
        status: organizations.status,
        createdAt: organizations.createdAt,
        planCode: subscriptions.planCode,
        bedLimit: subscriptions.bedLimit,
        propertyLimit: subscriptions.propertyLimit,
      })
      .from(organizations)
      .leftJoin(subscriptions, eq(subscriptions.organizationId, organizations.id))
      .orderBy(desc(organizations.createdAt));

    const [propCounts, bedCounts] = await Promise.all([
      db
        .select({
          organizationId: properties.organizationId,
          count: sql<number>`count(*)::int`,
        })
        .from(properties)
        .groupBy(properties.organizationId),
      db
        .select({
          organizationId: beds.organizationId,
          count: sql<number>`count(*)::int`,
        })
        .from(beds)
        .groupBy(beds.organizationId),
    ]);

    const propMap = new Map(propCounts.map((r) => [r.organizationId, r.count]));
    const bedMap = new Map(bedCounts.map((r) => [r.organizationId, r.count]));

    return orgs.map((o) => ({
      ...o,
      planCode: o.planCode ?? "free",
      bedLimit: o.bedLimit ?? 10,
      propertyLimit: o.propertyLimit ?? 1,
      propertyCount: propMap.get(o.id) ?? 0,
      bedCount: bedMap.get(o.id) ?? 0,
    }));
  }

  async findUserByEmailAnywhere(email: string) {
    const db = getDb();
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return rows[0] ?? null;
  }

  async provisionOrganizationTx(input: {
    organizationName: string;
    mode: string;
    ownerFullName: string;
    ownerEmail: string;
    passwordHash: string;
    planCode: keyof typeof PLAN_LIMITS;
  }) {
    const db = getDb();
    const limits = PLAN_LIMITS[input.planCode];

    return db.transaction(async (tx) => {
      const [org] = await tx
        .insert(organizations)
        .values({
          name: input.organizationName,
          mode: input.mode,
          status: "active",
        })
        .returning();

      if (!org) throw new Error("Failed to create organization");

      const [owner] = await tx
        .insert(users)
        .values({
          organizationId: org.id,
          email: input.ownerEmail,
          passwordHash: input.passwordHash,
          fullName: input.ownerFullName,
          status: "active",
        })
        .returning({ id: users.id, email: users.email, fullName: users.fullName });

      if (!owner) throw new Error("Failed to create owner user");

      await tx.insert(staffMemberships).values({
        organizationId: org.id,
        userId: owner.id,
        role: "owner",
        propertyScopeType: "all",
        propertyIds: [],
      });

      await tx.insert(subscriptions).values({
        organizationId: org.id,
        planCode: input.planCode,
        bedLimit: limits.bedLimit,
        propertyLimit: limits.propertyLimit,
        status: "active",
      });

      return { organization: org, owner };
    });
  }

  async updateOrganizationTx(orgId: string, input: UpdateOrganizationPlatformInput) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(organizations)
        .where(eq(organizations.id, orgId))
        .limit(1);

      if (!existing[0]) throw new NotFoundError("Organization not found");

      if (input.status) {
        await tx
          .update(organizations)
          .set({ status: input.status, updatedAt: new Date() })
          .where(eq(organizations.id, orgId));
      }

      if (input.planCode) {
        const limits = PLAN_LIMITS[input.planCode];
        const subRows = await tx
          .select({ id: subscriptions.id })
          .from(subscriptions)
          .where(eq(subscriptions.organizationId, orgId))
          .limit(1);

        if (subRows[0]) {
          await tx
            .update(subscriptions)
            .set({
              planCode: input.planCode,
              bedLimit: limits.bedLimit,
              propertyLimit: limits.propertyLimit,
              updatedAt: new Date(),
            })
            .where(eq(subscriptions.organizationId, orgId));
        } else {
          await tx.insert(subscriptions).values({
            organizationId: orgId,
            planCode: input.planCode,
            bedLimit: limits.bedLimit,
            propertyLimit: limits.propertyLimit,
            status: "active",
          });
        }
      }

      return { id: orgId, updated: true };
    });
  }
}

export class PlatformService {
  constructor(private readonly platformRepo: PlatformRepository) {}

  async listOrganizations() {
    return this.platformRepo.listOrganizations();
  }

  async provisionOrganization(ctx: AuthContext, input: ProvisionOrganizationInput) {
    const existingEmail = await this.platformRepo.findUserByEmailAnywhere(input.ownerEmail);
    if (existingEmail) {
      throw new ConflictError("DUPLICATE_RESOURCE", "An account with this owner email already exists");
    }

    const passwordHash = await hash(input.ownerPassword);
    const created = await this.platformRepo.provisionOrganizationTx({
      organizationName: input.organizationName,
      mode: input.mode,
      ownerFullName: input.ownerFullName,
      ownerEmail: input.ownerEmail,
      passwordHash,
      planCode: input.planCode,
    });

    await auditService.record({
      organizationId: created.organization.id,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "platform.org_provisioned",
      entityType: "organization",
      entityId: created.organization.id,
      afterSummary: {
        mode: input.mode,
        planCode: input.planCode,
        ownerEmail: input.ownerEmail,
      },
    });

    return created;
  }

  async updateOrganization(
    ctx: AuthContext,
    orgId: string,
    input: UpdateOrganizationPlatformInput,
  ) {
    const updated = await this.platformRepo.updateOrganizationTx(orgId, input);

    await auditService.record({
      organizationId: orgId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "platform.org_updated",
      entityType: "organization",
      entityId: orgId,
      afterSummary: input,
    });

    return updated;
  }
}

export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  list = async () => {
    try {
      await requirePlatformAdmin();
      const orgs = await this.platformService.listOrganizations();
      return okResponse(orgs);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  provision = async (req: NextRequest) => {
    try {
      const ctx = await requirePlatformAdmin();
      const body = provisionOrganizationSchema.parse(await req.json());
      const created = await this.platformService.provisionOrganization(ctx, body);
      return okResponse(created, "Organization and PG Owner provisioned successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  update = async (req: NextRequest, orgId: string) => {
    try {
      const ctx = await requirePlatformAdmin();
      const body = updateOrganizationPlatformSchema.parse(await req.json());
      const updated = await this.platformService.updateOrganization(ctx, orgId, body);
      return okResponse(updated, "Organization updated successfully");
    } catch (error) {
      return handleRouteError(error);
    }
  };
}

export const platformRepository = new PlatformRepository();
export const platformService = new PlatformService(platformRepository);
export const platformController = new PlatformController(platformService);
