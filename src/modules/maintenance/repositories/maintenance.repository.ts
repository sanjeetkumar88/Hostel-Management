import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { maintenanceTickets, ticketEvents } from "@/infrastructure/database/schema";

export class MaintenanceRepository {
  async list(input: {
    organizationId: string;
    propertyScopeType: "all" | "selected";
    authorizedPropertyIds: string[];
    propertyId?: string;
    status?: string;
    onlyCreatedBy?: string;
    page: number;
    limit: number;
  }) {
    const db = getDb();
    const conditions = [eq(maintenanceTickets.organizationId, input.organizationId)];

    if (input.propertyId) {
      conditions.push(eq(maintenanceTickets.propertyId, input.propertyId));
    } else if (input.propertyScopeType === "selected") {
      if (input.authorizedPropertyIds.length === 0) return { items: [], total: 0 };
      conditions.push(inArray(maintenanceTickets.propertyId, input.authorizedPropertyIds));
    }

    if (input.status) conditions.push(eq(maintenanceTickets.status, input.status));
    if (input.onlyCreatedBy) conditions.push(eq(maintenanceTickets.createdBy, input.onlyCreatedBy));

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(maintenanceTickets)
        .where(where)
        .orderBy(desc(maintenanceTickets.createdAt))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(maintenanceTickets)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async findById(organizationId: string, ticketId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(maintenanceTickets)
      .where(
        and(
          eq(maintenanceTickets.organizationId, organizationId),
          eq(maintenanceTickets.id, ticketId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async createTx(input: {
    organizationId: string;
    propertyId: string;
    roomId?: string;
    residentId?: string;
    category: string;
    description: string;
    photoS3Key?: string;
    priority: string;
    createdBy: string;
  }) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [ticket] = await tx
        .insert(maintenanceTickets)
        .values({
          organizationId: input.organizationId,
          propertyId: input.propertyId,
          roomId: input.roomId ?? null,
          residentId: input.residentId ?? null,
          category: input.category,
          description: input.description,
          photoS3Key: input.photoS3Key ?? null,
          priority: input.priority,
          status: "open",
          createdBy: input.createdBy,
        })
        .returning();

      if (!ticket) throw new Error("Failed to create ticket");

      await tx.insert(ticketEvents).values({
        organizationId: input.organizationId,
        ticketId: ticket.id,
        actorId: input.createdBy,
        eventType: input.priority === "emergency" ? "emergency_created" : "created",
        note: input.description,
      });

      return ticket;
    });
  }

  async updateTx(input: {
    organizationId: string;
    ticketId: string;
    status?: string;
    priority?: string;
    assignedTo?: string | null;
    note?: string;
    actorId: string;
  }) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [updated] = await tx
        .update(maintenanceTickets)
        .set({
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.assignedTo !== undefined ? { assignedTo: input.assignedTo } : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(maintenanceTickets.organizationId, input.organizationId),
            eq(maintenanceTickets.id, input.ticketId),
          ),
        )
        .returning();

      if (!updated) return null;

      await tx.insert(ticketEvents).values({
        organizationId: input.organizationId,
        ticketId: updated.id,
        actorId: input.actorId,
        eventType: input.status ? `status_${input.status}` : "updated",
        note: input.note ?? null,
      });

      return updated;
    });
  }
}
