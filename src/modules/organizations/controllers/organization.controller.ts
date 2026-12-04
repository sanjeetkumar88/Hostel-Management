import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";
import { OrganizationService } from "../services/organization.service";
import { updateOrganizationSchema } from "../validators/organization.validator";

export class OrganizationController {
  constructor(private readonly orgService: OrganizationService) {}

  getCurrent = async () => {
    try {
      const ctx = await requireAuth("org:read");
      const org = await this.orgService.getCurrent(ctx);
      return okResponse(org);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  updateCurrent = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("org:write");
      const body = updateOrganizationSchema.parse(await req.json());
      const updated = await this.orgService.updateCurrent(ctx, body);
      return okResponse(updated, "Organization updated successfully");
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
