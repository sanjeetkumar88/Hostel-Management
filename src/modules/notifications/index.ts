import crypto from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/infrastructure/database/connection";
import { notifications } from "@/infrastructure/database/schema";
import { getNotificationAdapter } from "@/infrastructure/notifications/notification.port";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError } from "@/shared/errors/app-error";

export const createAnnouncementSchema = z
  .object({
    propertyId: z.string().uuid().optional(),
    title: z.string().trim().min(2).max(160),
    message: z.string().trim().min(5).max(2000),
    targetRole: z.string().trim().max(48).optional(),
    channel: z.enum(["in_app", "email", "whatsapp"]).default("in_app"),
    dedupKey: z.string().trim().max(160).optional(),
  })
  .strict();

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;

export class NotificationService {
  async list(ctx: AuthContext, page = 1, limit = 20) {
    const db = getDb();
    const offset = (page - 1) * limit;
    const where = eq(notifications.organizationId, ctx.organizationId);

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(notifications)
        .where(where)
        .orderBy(desc(notifications.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(notifications)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async sendAnnouncement(ctx: AuthContext, input: CreateAnnouncementInput) {
    if (input.propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, input.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const dedupKey =
      input.dedupKey ?? `${ctx.organizationId}:${input.channel}:${crypto.randomUUID()}`;

    const adapter = getNotificationAdapter();
    const delivery = await adapter.send({
      channel: input.channel,
      recipient: input.targetRole ?? "all",
      title: input.title,
      message: input.message,
    });

    const db = getDb();
    const inserted = await db
      .insert(notifications)
      .values({
        organizationId: ctx.organizationId,
        propertyId: input.propertyId ?? null,
        title: input.title,
        message: input.message,
        targetRole: input.targetRole ?? null,
        channel: input.channel,
        dedupKey,
        status: delivery.delivered ? "sent" : "failed",
        errorMessage: delivery.errorMessage ?? null,
        createdBy: ctx.userId,
      })
      .onConflictDoNothing()
      .returning();

    if (!inserted[0]) {
      const existing = await db
        .select()
        .from(notifications)
        .where(and(eq(notifications.organizationId, ctx.organizationId), eq(notifications.dedupKey, dedupKey)))
        .limit(1);
      return { notification: existing[0]!, deduplicated: true };
    }

    return { notification: inserted[0], deduplicated: false };
  }
}

export const notificationService = new NotificationService();
