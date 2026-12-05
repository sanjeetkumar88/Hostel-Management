import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { getDb } from "@/infrastructure/database/connection";
import {
  beds,
  invoices,
  maintenanceTickets,
  stays,
} from "@/infrastructure/database/schema";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError } from "@/shared/errors/app-error";

export class ReportService {
  async getCommandCenter(ctx: AuthContext, propertyId?: string) {
    if (propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const db = getDb();
    const propFilter = (col: AnyPgColumn) => {
      if (propertyId) return eq(col, propertyId);
      if (ctx.propertyScopeType === "selected" && ctx.propertyIds.length > 0) {
        return inArray(col, ctx.propertyIds);
      }
      return undefined;
    };

    const [bedStats] = await db
      .select({
        vacantSellable: sql<number>`count(*) filter (where ${beds.status} = 'vacant' and ${beds.isSellable} = true)::int`,
        occupied: sql<number>`count(*) filter (where ${beds.status} = 'occupied')::int`,
        maintenance: sql<number>`count(*) filter (where ${beds.status} = 'maintenance')::int`,
      })
      .from(beds)
      .where(and(eq(beds.organizationId, ctx.organizationId), propFilter(beds.propertyId)));

    const [ticketStats] = await db
      .select({
        openTickets: sql<number>`count(*) filter (where ${maintenanceTickets.status} in ('open', 'assigned', 'in_progress', 'reopened'))::int`,
      })
      .from(maintenanceTickets)
      .where(
        and(
          eq(maintenanceTickets.organizationId, ctx.organizationId),
          propFilter(maintenanceTickets.propertyId),
        ),
      );

    const [overdueStats] = await db
      .select({
        overdueInvoices: sql<number>`count(*) filter (where ${invoices.status} in ('issued', 'partially_paid'))::int`,
      })
      .from(invoices)
      .where(and(eq(invoices.organizationId, ctx.organizationId), propFilter(invoices.propertyId)));

    const [stayStats] = await db
      .select({
        activeStays: sql<number>`count(*) filter (where ${stays.status} = 'checked_in')::int`,
        noticeGiven: sql<number>`count(*) filter (where ${stays.status} = 'notice_given')::int`,
      })
      .from(stays)
      .where(and(eq(stays.organizationId, ctx.organizationId), propFilter(stays.propertyId)));

    return {
      vacantSellableBeds: bedStats?.vacantSellable ?? 0,
      occupiedBeds: bedStats?.occupied ?? 0,
      maintenanceBeds: bedStats?.maintenance ?? 0,
      openTickets: ticketStats?.openTickets ?? 0,
      unpaidInvoices: overdueStats?.overdueInvoices ?? 0,
      activeStays: stayStats?.activeStays ?? 0,
      departuresPending: stayStats?.noticeGiven ?? 0,
    };
  }

  async exportInvoicesCsv(ctx: AuthContext, propertyId?: string): Promise<string> {
    if (propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    const db = getDb();
    const conditions = [eq(invoices.organizationId, ctx.organizationId)];
    if (propertyId) {
      conditions.push(eq(invoices.propertyId, propertyId));
    } else if (ctx.propertyScopeType === "selected") {
      if (ctx.propertyIds.length === 0) return "invoiceNumber,billingCycle,status,totalAmount,paidAmount,dueDate\n";
      conditions.push(inArray(invoices.propertyId, ctx.propertyIds));
    }

    const rows = await db
      .select()
      .from(invoices)
      .where(and(...conditions))
      .orderBy(desc(invoices.createdAt))
      .limit(5000);

    const header = "invoiceNumber,billingCycle,status,totalAmount,paidAmount,dueDate";
    const lines = rows.map(
      (r) =>
        `${r.invoiceNumber},${r.billingCycle},${r.status},${r.totalAmount},${r.paidAmount},${r.dueDate}`,
    );
    return [header, ...lines].join("\n");
  }
}

export const reportService = new ReportService();
