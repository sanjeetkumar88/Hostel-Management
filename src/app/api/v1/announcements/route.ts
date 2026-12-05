import { NextRequest } from "next/server";
import { createAnnouncementSchema, notificationService } from "@/modules/notifications";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse, paginatedResponse } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("notifications:read");
    const page = Number(req.nextUrl.searchParams.get("page") ?? "1") || 1;
    const limit = Math.min(100, Number(req.nextUrl.searchParams.get("limit") ?? "20") || 20);
    const { items, total } = await notificationService.list(ctx, page, limit);
    return paginatedResponse(items, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("notifications:write");
    const body = createAnnouncementSchema.parse(await req.json());
    const result = await notificationService.sendAnnouncement(ctx, body);
    return okResponse(result, "Announcement processed", 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
