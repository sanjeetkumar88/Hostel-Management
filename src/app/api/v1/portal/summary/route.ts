import { portalService } from "@/modules/portal";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireAuth();
    const data = await portalService.getResidentSummary(ctx);
    return okResponse(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
