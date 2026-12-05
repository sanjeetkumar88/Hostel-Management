import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import {
  bedAllocations,
  billingRuns,
  invoiceLineItems,
  invoices,
  ledgerEntries,
  residents,
  stays,
} from "@/infrastructure/database/schema";
import { fromPaise, toPaise } from "../domain/money";

export class BillingRepository {
  async listInvoices(input: {
    organizationId: string;
    propertyScopeType: "all" | "selected";
    authorizedPropertyIds: string[];
    propertyId?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const db = getDb();
    const conditions = [eq(invoices.organizationId, input.organizationId)];

    if (input.propertyId) {
      conditions.push(eq(invoices.propertyId, input.propertyId));
    } else if (input.propertyScopeType === "selected") {
      if (input.authorizedPropertyIds.length === 0) return { items: [], total: 0 };
      conditions.push(inArray(invoices.propertyId, input.authorizedPropertyIds));
    }
    if (input.status) {
      conditions.push(eq(invoices.status, input.status));
    }

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          billingCycle: invoices.billingCycle,
          status: invoices.status,
          totalAmount: invoices.totalAmount,
          paidAmount: invoices.paidAmount,
          dueDate: invoices.dueDate,
          stayId: invoices.stayId,
          propertyId: invoices.propertyId,
          residentName: residents.fullName,
          createdAt: invoices.createdAt,
        })
        .from(invoices)
        .innerJoin(stays, eq(invoices.stayId, stays.id))
        .innerJoin(residents, eq(stays.residentId, residents.id))
        .where(where)
        .orderBy(desc(invoices.createdAt))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(invoices)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async runCycleTx(input: {
    organizationId: string;
    propertyId: string;
    billingCycle: string;
    dueDate: string;
    discountPaise: number;
    lateFeePaise: number;
    startedBy: string;
  }) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const activeAllocations = await tx
        .select({
          stayId: stays.id,
          agreedMonthlyRate: bedAllocations.agreedMonthlyRate,
        })
        .from(stays)
        .innerJoin(
          bedAllocations,
          and(eq(bedAllocations.stayId, stays.id), eq(bedAllocations.status, "active")),
        )
        .where(
          and(
            eq(stays.organizationId, input.organizationId),
            eq(stays.propertyId, input.propertyId),
            inArray(stays.status, ["checked_in", "notice_given"]),
          ),
        );

      let invoicesCreated = 0;

      for (const alloc of activeAllocations) {
        const subtotalPaise = toPaise(alloc.agreedMonthlyRate);
        const totalPaise = Math.max(
          0,
          subtotalPaise - input.discountPaise + input.lateFeePaise,
        );
        const invoiceNumber = `INV-${input.billingCycle.replace("-", "")}-${alloc.stayId.slice(0, 8).toUpperCase()}`;

        const inserted = await tx
          .insert(invoices)
          .values({
            organizationId: input.organizationId,
            propertyId: input.propertyId,
            stayId: alloc.stayId,
            invoiceNumber,
            billingCycle: input.billingCycle,
            status: totalPaise === 0 ? "paid" : "issued",
            subtotal: fromPaise(subtotalPaise),
            discountTotal: fromPaise(input.discountPaise),
            lateFeeTotal: fromPaise(input.lateFeePaise),
            totalAmount: fromPaise(totalPaise),
            dueDate: input.dueDate,
          })
          .onConflictDoNothing()
          .returning({ id: invoices.id });

        const inv = inserted[0];
        if (!inv) {
          // Already generated for this (stay_id, billing_cycle) — idempotent skip
          continue;
        }

        await tx.insert(invoiceLineItems).values({
          organizationId: input.organizationId,
          invoiceId: inv.id,
          category: "rent",
          description: `Monthly rent for ${input.billingCycle}`,
          amount: fromPaise(subtotalPaise),
        });

        if (totalPaise > 0) {
          await tx.insert(ledgerEntries).values({
            organizationId: input.organizationId,
            propertyId: input.propertyId,
            stayId: alloc.stayId,
            accountType: "receivable",
            entryType: "charge",
            amount: fromPaise(totalPaise),
            referenceType: "invoice",
            referenceId: inv.id,
            description: `Invoice ${invoiceNumber} (${input.billingCycle})`,
            createdBy: input.startedBy,
          });
        }

        invoicesCreated++;
      }

      const [run] = await tx
        .insert(billingRuns)
        .values({
          organizationId: input.organizationId,
          propertyId: input.propertyId,
          billingCycle: input.billingCycle,
          status: "completed",
          invoicesCreated,
          startedBy: input.startedBy,
        })
        .returning();

      return { run: run!, invoicesCreated };
    });
  }
}
