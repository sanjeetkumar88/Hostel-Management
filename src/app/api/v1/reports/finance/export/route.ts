import { NextRequest, NextResponse } from "next/server";
import { reportService } from "@/modules/reports";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("reports:export");
    const propertyId = req.nextUrl.searchParams.get("propertyId") ?? undefined;
    const csv = await reportService.exportInvoicesCsv(ctx, propertyId);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="finance-invoices-export.csv"',
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
