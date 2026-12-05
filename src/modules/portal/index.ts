import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import {
  bedAllocations,
  beds,
  invoices,
  maintenanceTickets,
  notifications,
  residents,
  stays,
} from "@/infrastructure/database/schema";
import { ledgerService } from "@/modules/ledger";
import type { AuthContext } from "@/shared/auth/session-context";

export class PortalService {
  /** FR-15: Strictly returns only the authenticated resident's own records. */
  async getResidentSummary(ctx: AuthContext) {
    const db = getDb();
    const resRows = await db
      .select()
      .from(residents)
      .where(and(eq(residents.organizationId, ctx.organizationId), eq(residents.userId, ctx.userId)))
      .limit(1);

    const resident = resRows[0] ?? null;
    if (!resident) {
      return {
        resident: null,
        activeStay: null,
        assignedBed: null,
        ledgerSummary: null,
        invoices: [],
        tickets: [],
        announcements: [],
      };
    }

    const stayRows = await db
      .select()
      .from(stays)
      .where(and(eq(stays.organizationId, ctx.organizationId), eq(stays.residentId, resident.id)))
      .orderBy(desc(stays.createdAt))
      .limit(1);

    const activeStay = stayRows[0] ?? null;

    const [allocRows, invoiceRows, ticketRows, noticeRows, ledgerData] = await Promise.all([
      activeStay
        ? db
            .select({ bedCode: beds.bedCode, monthlyRate: bedAllocations.agreedMonthlyRate })
            .from(bedAllocations)
            .innerJoin(beds, eq(bedAllocations.bedId, beds.id))
            .where(and(eq(bedAllocations.stayId, activeStay.id), eq(bedAllocations.status, "active")))
            .limit(1)
        : Promise.resolve([]),
      activeStay
        ? db
            .select()
            .from(invoices)
            .where(and(eq(invoices.organizationId, ctx.organizationId), eq(invoices.stayId, activeStay.id)))
            .orderBy(desc(invoices.createdAt))
            .limit(12)
        : Promise.resolve([]),
      db
        .select()
        .from(maintenanceTickets)
        .where(
          and(
            eq(maintenanceTickets.organizationId, ctx.organizationId),
            eq(maintenanceTickets.residentId, resident.id),
          ),
        )
        .orderBy(desc(maintenanceTickets.createdAt))
        .limit(10),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.organizationId, ctx.organizationId))
        .orderBy(desc(notifications.createdAt))
        .limit(10),
      activeStay ? ledgerService.getStayLedger(ctx, activeStay.id) : Promise.resolve(null),
    ]);

    return {
      resident,
      activeStay,
      assignedBed: allocRows[0] ?? null,
      ledgerSummary: ledgerData?.summary ?? null,
      invoices: invoiceRows,
      tickets: ticketRows,
      announcements: noticeRows,
    };
  }
}

export const portalService = new PortalService();
