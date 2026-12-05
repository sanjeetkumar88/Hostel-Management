import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse, paginatedResponse } from "@/shared/response/api-response";
import { ResidentService } from "../services/resident.service";
import {
  createResidentSchema,
  listResidentsQuerySchema,
  registerDocumentSchema,
} from "../validators/resident.validator";

export class ResidentController {
  constructor(private readonly residentService: ResidentService) {}

  list = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("residents:read");
      const query = listResidentsQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total } = await this.residentService.listResidents(ctx, query);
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
      const ctx = await requireAuth("residents:write");
      const body = createResidentSchema.parse(await req.json());
      const { resident, resumed } = await this.residentService.onboardResident(ctx, body);
      return okResponse(
        resident,
        resumed ? "Resumed existing resident onboarding" : "Resident onboarded successfully",
        resumed ? 200 : 201,
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };

  registerDocument = async (req: NextRequest, residentId: string) => {
    try {
      const ctx = await requireAuth("residents:write");
      const body = registerDocumentSchema.parse(await req.json());
      const doc = await this.residentService.registerDocument(ctx, residentId, body);
      return okResponse(doc, "Document registered successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
