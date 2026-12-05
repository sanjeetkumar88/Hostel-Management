import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse, paginatedResponse } from "@/shared/response/api-response";
import { MaintenanceService } from "../services/maintenance.service";
import {
  createTicketSchema,
  listTicketsQuerySchema,
  updateTicketSchema,
} from "../validators/maintenance.validator";

export class MaintenanceController {
  constructor(private readonly maintenanceService: MaintenanceService) {}

  list = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("tickets:read");
      const query = listTicketsQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total } = await this.maintenanceService.listTickets(ctx, query);
      return paginatedResponse(items, {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      });
    } catch (error) {
      return handleRouteError(error);
    }
  };

  create = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("tickets:create");
      const body = createTicketSchema.parse(await req.json());
      const created = await this.maintenanceService.createTicket(ctx, body);
      return okResponse(created, "Maintenance ticket submitted", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  update = async (req: NextRequest, ticketId: string) => {
    try {
      const ctx = await requireAuth("tickets:manage");
      const body = updateTicketSchema.parse(await req.json());
      const updated = await this.maintenanceService.updateTicket(ctx, ticketId, body);
      return okResponse(updated, "Ticket updated successfully");
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
