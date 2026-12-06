import { and, eq, ilike, or } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/infrastructure/database/connection";
import { beds, invoices, payments, residents } from "@/infrastructure/database/schema";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth();
    const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
    if (q.length < 2) {
      return okResponse({ residents: [], beds: [], invoices: [], payments: [] });
    }

    const pattern = `%${q}%`;
    const db = getDb();

    const [resRows, bedRows, invRows, payRows] = await Promise.all([
      db
        .select({ id: residents.id, fullName: residents.fullName, phone: residents.phone })
        .from(residents)
        .where(
          and(
            eq(residents.organizationId, ctx.organizationId),
            or(ilike(residents.fullName, pattern), ilike(residents.phone, pattern)),
          ),
        )
        .limit(5),
      db
        .select({ id: beds.id, bedCode: beds.bedCode, status: beds.status, propertyId: beds.propertyId })
        .from(beds)
        .where(and(eq(beds.organizationId, ctx.organizationId), ilike(beds.bedCode, pattern)))
        .limit(5),
      db
        .select({ id: invoices.id, invoiceNumber: invoices.invoiceNumber, status: invoices.status, totalAmount: invoices.totalAmount })
        .from(invoices)
        .where(and(eq(invoices.organizationId, ctx.organizationId), ilike(invoices.invoiceNumber, pattern)))
        .limit(5),
      db
        .select({ id: payments.id, receiptNumber: payments.receiptNumber, amount: payments.amount, status: payments.status })
        .from(payments)
        .where(and(eq(payments.organizationId, ctx.organizationId), ilike(payments.receiptNumber, pattern)))
        .limit(5),
    ]);

    return okResponse({
      residents: resRows,
      beds: bedRows,
      invoices: invRows,
      payments: payRows,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
