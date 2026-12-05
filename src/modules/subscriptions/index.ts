import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/infrastructure/database/connection";
import {
  beds,
  organizations,
  properties,
  residents,
  subscriptions,
} from "@/infrastructure/database/schema";
import { auditService } from "@/modules/audit";
import type { AuthContext } from "@/shared/auth/session-context";
import { BusinessRuleError } from "@/shared/errors/app-error";

export const PLAN_LIMITS = {
  free: { bedLimit: 10, propertyLimit: 1 },
  starter: { bedLimit: 50, propertyLimit: 1 },
  professional: { bedLimit: 200, propertyLimit: 3 },
  business: { bedLimit: 750, propertyLimit: 10 },
} as const;

export const updatePlanSchema = z
  .object({
    planCode: z.enum(["free", "starter", "professional", "business"]),
  })
  .strict();

export class SubscriptionRepository {
  async findOrCreate(organizationId: string) {
    const db = getDb();
    const existing = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId))
      .limit(1);

    if (existing[0]) return existing[0];

    const [created] = await db
      .insert(subscriptions)
      .values({
        organizationId,
        planCode: "free",
        bedLimit: PLAN_LIMITS.free.bedLimit,
        propertyLimit: PLAN_LIMITS.free.propertyLimit,
        status: "trialing",
      })
      .returning();
    return created!;
  }

  async updatePlan(organizationId: string, planCode: keyof typeof PLAN_LIMITS) {
    const db = getDb();
    const limits = PLAN_LIMITS[planCode];
    const [updated] = await db
      .update(subscriptions)
      .set({
        planCode,
        bedLimit: limits.bedLimit,
        propertyLimit: limits.propertyLimit,
        status: "active",
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.organizationId, organizationId))
      .returning();
    return updated!;
  }

  async getUsageCounts(organizationId: string) {
    const db = getDb();
    const [[propRow], [bedRow]] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(properties)
        .where(eq(properties.organizationId, organizationId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(beds)
        .where(eq(beds.organizationId, organizationId)),
    ]);
    return {
      propertyCount: propRow?.count ?? 0,
      bedCount: bedRow?.count ?? 0,
    };
  }

  async exportOrganizationSnapshot(organizationId: string) {
    const db = getDb();
    const [[org], propList, resList, bedList] = await Promise.all([
      db.select().from(organizations).where(eq(organizations.id, organizationId)).limit(1),
      db.select().from(properties).where(eq(properties.organizationId, organizationId)),
      db.select().from(residents).where(eq(residents.organizationId, organizationId)),
      db.select().from(beds).where(eq(beds.organizationId, organizationId)),
    ]);
    return { organization: org ?? null, properties: propList, residents: resList, beds: bedList };
  }
}

export class SubscriptionService {
  constructor(private readonly subRepo: SubscriptionRepository) {}

  async getCurrent(ctx: AuthContext) {
    const [subscription, usage] = await Promise.all([
      this.subRepo.findOrCreate(ctx.organizationId),
      this.subRepo.getUsageCounts(ctx.organizationId),
    ]);
    return { subscription, usage };
  }

  async changePlan(ctx: AuthContext, planCode: keyof typeof PLAN_LIMITS) {
    await this.subRepo.findOrCreate(ctx.organizationId);
    const usage = await this.subRepo.getUsageCounts(ctx.organizationId);
    const targetLimits = PLAN_LIMITS[planCode];

    if (usage.bedCount > targetLimits.bedLimit || usage.propertyCount > targetLimits.propertyLimit) {
      throw new BusinessRuleError(
        `Current usage (${usage.propertyCount} properties, ${usage.bedCount} beds) exceeds '${planCode}' limits`,
      );
    }

    const updated = await this.subRepo.updatePlan(ctx.organizationId, planCode);
    await auditService.record({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "subscription.plan_changed",
      entityType: "subscription",
      entityId: updated.id,
      afterSummary: { planCode },
    });
    return updated;
  }

  /** FR-17: Organization data export remains available even during grace period/nonpayment. */
  async exportOrganizationData(ctx: AuthContext) {
    const snapshot = await this.subRepo.exportOrganizationSnapshot(ctx.organizationId);
    await auditService.record({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "organization.data_exported",
      entityType: "organization",
      entityId: ctx.organizationId,
    });
    return snapshot;
  }
}

export const subscriptionRepository = new SubscriptionRepository();
export const subscriptionService = new SubscriptionService(subscriptionRepository);
