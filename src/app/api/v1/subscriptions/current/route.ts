import { NextRequest } from "next/server";
import { subscriptionService, updatePlanSchema } from "@/modules/subscriptions";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireAuth("org:read");
    const data = await subscriptionService.getCurrent(ctx);
    return okResponse(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("org:write");
    const body = updatePlanSchema.parse(await req.json());
    const updated = await subscriptionService.changePlan(ctx, body.planCode);
    return okResponse(updated, "Subscription plan updated");
  } catch (error) {
    return handleRouteError(error);
  }
}
