import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, NotFoundError } from "@/shared/errors/app-error";
import { MaintenanceRepository } from "../repositories/maintenance.repository";
import type {
  CreateTicketInput,
  ListTicketsQuery,
  UpdateTicketInput,
} from "../validators/maintenance.validator";

export class MaintenanceService {
  constructor(private readonly maintenanceRepo: MaintenanceRepository) {}

  async listTickets(ctx: AuthContext, query: ListTicketsQuery) {
    if (query.propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, query.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    return this.maintenanceRepo.list({
      organizationId: ctx.organizationId,
      propertyScopeType: ctx.propertyScopeType,
      authorizedPropertyIds: ctx.propertyIds,
      propertyId: query.propertyId,
      status: query.status,
      onlyCreatedBy: ctx.role === "resident" ? ctx.userId : undefined,
      page: query.page,
      limit: query.limit,
    });
  }

  async createTicket(ctx: AuthContext, input: CreateTicketInput) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, input.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const ticket = await this.maintenanceRepo.createTx({
      organizationId: ctx.organizationId,
      ...input,
      createdBy: ctx.userId,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "ticket.created",
      entityType: "maintenance_ticket",
      entityId: ticket.id,
      afterSummary: { category: ticket.category, priority: ticket.priority },
    });

    return ticket;
  }

  async updateTicket(ctx: AuthContext, ticketId: string, input: UpdateTicketInput) {
    const existing = await this.maintenanceRepo.findById(ctx.organizationId, ticketId);
    if (!existing) throw new NotFoundError("Ticket not found");

    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, existing.propertyId)) {
      throw new AuthorizationError("You do not have access to this ticket's property");
    }

    const updated = await this.maintenanceRepo.updateTx({
      organizationId: ctx.organizationId,
      ticketId,
      ...input,
      actorId: ctx.userId,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: existing.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "ticket.updated",
      entityType: "maintenance_ticket",
      entityId: ticketId,
      beforeSummary: { status: existing.status, priority: existing.priority },
      afterSummary: { status: updated?.status, priority: updated?.priority },
    });

    return updated!;
  }
}
