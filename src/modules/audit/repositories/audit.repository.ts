import { getDb } from "@/infrastructure/database/connection";
import { auditLogs } from "@/infrastructure/database/schema";

export interface RecordAuditInput {
  organizationId: string;
  propertyId?: string | null;
  actorId: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string;
  beforeSummary?: Record<string, unknown> | null;
  afterSummary?: Record<string, unknown> | null;
  requestId?: string;
  ipAddress?: string;
}

export class AuditRepository {
  async insert(input: RecordAuditInput): Promise<void> {
    const db = getDb();
    await db.insert(auditLogs).values({
      organizationId: input.organizationId,
      propertyId: input.propertyId ?? null,
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      reason: input.reason ?? null,
      beforeSummary: input.beforeSummary ?? null,
      afterSummary: input.afterSummary ?? null,
      requestId: input.requestId ?? null,
      ipAddress: input.ipAddress ?? null,
    });
  }
}
