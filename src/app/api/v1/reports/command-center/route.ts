import { NextRequest } from "next/server";
import { reportService } from "@/modules/reports";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("reports:read");
    const propertyId = req.nextUrl.searchParams.get("propertyId") ?? undefined;
    const summary = await reportService.getCommandCenter(ctx, propertyId);
    return okResponse(summary);
  } catch (error) {
    return handleRouteError(error);
  }
}
