import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { executeIdempotent } from "@/shared/http/idempotency";
import { handleRouteError, okResponse, paginatedResponse } from "@/shared/response/api-response";
import { AllocationService } from "../services/allocation.service";
import {
  checkInStaySchema,
  createAllocationSchema,
  listAllocationsQuerySchema,
  transferAllocationSchema,
} from "../validators/allocation.validator";

export class AllocationController {
  constructor(private readonly allocationService: AllocationService) {}

  list = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("beds:read");
      const query = listAllocationsQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total } = await this.allocationService.listAllocations(ctx, query);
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

  allocate = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("allocations:write");
      const rawBody = await req.json();
      const body = createAllocationSchema.parse(rawBody);
      return await executeIdempotent(req, ctx, "POST:/api/v1/allocations", rawBody, async () => {
        const result = await this.allocationService.allocateBed(ctx, body);
        return {
          status: 201,
          body: {
            success: true,
            message: body.mode === "assign" ? "Bed assigned successfully" : "Bed reserved successfully",
            data: result,
          },
        };
      });
    } catch (error) {
      return handleRouteError(error);
    }
  };

  transfer = async (req: NextRequest, allocationId: string) => {
    try {
      const ctx = await requireAuth("allocations:write");
      const rawBody = await req.json();
      const body = transferAllocationSchema.parse(rawBody);
      return await executeIdempotent(
        req,
        ctx,
        `POST:/api/v1/allocations/${allocationId}/transfer`,
        rawBody,
        async () => {
          const result = await this.allocationService.transferBed(ctx, allocationId, body);
          return {
            status: 200,
            body: {
              success: true,
              message: "Bed transferred successfully",
              data: result,
            },
          };
        },
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };

  checkIn = async (req: NextRequest, stayId: string) => {
    try {
      const ctx = await requireAuth("allocations:write");
      const body = checkInStaySchema.parse(await req.json());
      const stay = await this.allocationService.checkInStay(ctx, stayId, body);
      return okResponse(stay, "Resident checked in successfully");
    } catch (error) {
      return handleRouteError(error);
    }
  };

  cancel = async (_req: NextRequest, stayId: string) => {
    try {
      const ctx = await requireAuth("allocations:write");
      const stay = await this.allocationService.cancelStay(ctx, stayId);
      return okResponse(stay, "Reservation cancelled and bed hold released");
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
