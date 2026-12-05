import { subscriptionService } from "@/modules/subscriptions";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const ctx = await requireAuth("org:export");
    const data = await subscriptionService.exportOrganizationData(ctx);
    return okResponse(data, "Organization data export ready");
  } catch (error) {
    return handleRouteError(error);
  }
}
