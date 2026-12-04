import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";
import { BedService } from "../services/bed.service";
import {
  createBedSchema,
  listBedsQuerySchema,
  updateBedStatusSchema,
} from "../validators/bed.validator";

export class BedController {
  constructor(private readonly bedService: BedService) {}

  list = async (req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("beds:read");
      const query = listBedsQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total, summary } = await this.bedService.listBeds(ctx, propertyId, query);
      return NextResponse.json(
        {
          success: true,
          data: items,
          summary,
          pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages: Math.ceil(total / query.limit),
          },
        },
        { status: 200 },
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };

  create = async (req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("beds:write");
      const body = createBedSchema.parse(await req.json());
      const created = await this.bedService.createBed(ctx, propertyId, body);
      return okResponse(created, "Bed created successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  updateStatus = async (req: NextRequest, bedId: string) => {
    try {
      const ctx = await requireAuth("beds:write");
      const body = updateBedStatusSchema.parse(await req.json());
      const updated = await this.bedService.updateBedStatus(ctx, bedId, body);
      return okResponse(updated, "Bed status updated successfully");
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
