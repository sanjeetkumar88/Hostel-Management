import { NextRequest } from "next/server";
import { ledgerService } from "@/modules/ledger";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ stayId: string }> },
) {
  try {
    const ctx = await requireAuth("ledger:read");
    const { stayId } = await context.params;
    const data = await ledgerService.getStayLedger(ctx, stayId);
    return okResponse(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
