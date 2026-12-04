import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse, paginatedResponse } from "@/shared/response/api-response";
import { StaffService } from "../services/staff.service";
import {
  inviteStaffSchema,
  listStaffQuerySchema,
  updateStaffScopeSchema,
} from "../validators/staff.validator";

export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  list = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("staff:read");
      const query = listStaffQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total } = await this.staffService.listStaff(ctx, query);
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

  invite = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("staff:write");
      const body = inviteStaffSchema.parse(await req.json());
      const result = await this.staffService.inviteStaff(ctx, body);
      return okResponse(result, "Staff member invited successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  updateScope = async (req: NextRequest, userId: string) => {
    try {
      const ctx = await requireAuth("staff:write");
      const body = updateStaffScopeSchema.parse(await req.json());
      const result = await this.staffService.updateScope(ctx, userId, body);
      return okResponse(result, "Staff scope updated successfully");
    } catch (error) {
      return handleRouteError(error);
    }
  };

  revoke = async (_req: NextRequest, userId: string) => {
    try {
      const ctx = await requireAuth("staff:write");
      const result = await this.staffService.revokeStaff(ctx, userId);
      return okResponse(result, "Staff access revoked immediately");
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
