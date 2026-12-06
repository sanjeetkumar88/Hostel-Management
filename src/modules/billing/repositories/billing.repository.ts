import { and, desc, eq, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import {
  bedAllocations,
  beds,
  billingRuns,
  invoiceLineItems,
  invoices,
  invoiceSequences,
  ledgerEntries,
  residents,
  stays,
} from "@/infrastructure/database/schema";
import {
  calculateOverlapDays,
  calculateProratedRentPaise,
  fromPaise,
  toPaise,
} from "../domain/money";

function getCycleBounds(billingCycle: string): {
  cycleStart: string;
  cycleEnd: string;
  daysInMonth: number;
  fiscalYear: number;
} {
  const [yearStr, monthStr] = billingCycle.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    cycleStart: `${billingCycle}-01`,
    cycleEnd: `${billingCycle}-${String(daysInMonth).padStart(2, "0")}`,
    daysInMonth,
    fiscalYear: year,
  };
}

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
          subtotal: invoices.subtotal,
          discountTotal: invoices.discountTotal,
          lateFeeTotal: invoices.lateFeeTotal,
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
    discounts?: Array<{ stayId: string; amount: string; reason: string }>;
    startedBy: string;
  }) {
    const db = getDb();
    const { cycleStart, cycleEnd, daysInMonth, fiscalYear } = getCycleBounds(input.billingCycle);
    const discountOverrideMap = new Map(
      (input.discounts ?? []).map((d) => [d.stayId, d]),
    );

    return db.transaction(async (tx) => {
      // Query all allocations overlapping this billing cycle (supports mid-month check-in, transfer, checkout)
      const overlappingAllocations = await tx
        .select({
          stayId: stays.id,
          stayDiscountAmount: stays.discountAmount,
          stayDiscountReason: stays.discountReason,
          bedCode: beds.bedCode,
          startDate: bedAllocations.startDate,
          endDate: bedAllocations.endDate,
          agreedMonthlyRate: bedAllocations.agreedMonthlyRate,
        })
        .from(bedAllocations)
        .innerJoin(stays, eq(bedAllocations.stayId, stays.id))
        .innerJoin(beds, eq(bedAllocations.bedId, beds.id))
        .where(
          and(
            eq(bedAllocations.organizationId, input.organizationId),
            eq(bedAllocations.propertyId, input.propertyId),
            inArray(bedAllocations.status, ["active", "closed"]),
            inArray(stays.status, ["checked_in", "notice_given", "checked_out"]),
            lte(bedAllocations.startDate, cycleEnd),
            or(isNull(bedAllocations.endDate), sql`${bedAllocations.endDate} >= ${cycleStart}`),
          ),
        );

      // Group allocation segments per stayId
      const staySegments = new Map<
        string,
        {
          stayDiscountAmount: string;
          stayDiscountReason: string | null;
          segments: typeof overlappingAllocations;
        }
      >();

      for (const row of overlappingAllocations) {
        const days = calculateOverlapDays(cycleStart, cycleEnd, row.startDate, row.endDate);
        if (days <= 0) continue;
        const entry = staySegments.get(row.stayId) ?? {
          stayDiscountAmount: row.stayDiscountAmount,
          stayDiscountReason: row.stayDiscountReason,
          segments: [],
        };
        entry.segments.push(row);
        staySegments.set(row.stayId, entry);
      }

      let invoicesCreated = 0;

      for (const [stayId, info] of staySegments.entries()) {
        // Check idempotency BEFORE incrementing sequence so re-runs don't burn sequence numbers
        const existingInv = await tx
          .select({ id: invoices.id })
          .from(invoices)
          .where(and(eq(invoices.stayId, stayId), eq(invoices.billingCycle, input.billingCycle)))
          .limit(1);

        if (existingInv[0]) {
          continue;
        }

        let subtotalPaise = 0;
        const lineItemsToInsert: Array<{
          category: string;
          description: string;
          amount: string;
        }> = [];

        for (const seg of info.segments) {
          const daysOccupied = calculateOverlapDays(cycleStart, cycleEnd, seg.startDate, seg.endDate);
          if (daysOccupied <= 0) continue;
          const monthlyPaise = toPaise(seg.agreedMonthlyRate);
          const proratedPaise = calculateProratedRentPaise(monthlyPaise, daysOccupied, daysInMonth);
          subtotalPaise += proratedPaise;

          const effStart = seg.startDate > cycleStart ? seg.startDate : cycleStart;
          const effEnd = seg.endDate && seg.endDate < cycleEnd ? seg.endDate : cycleEnd;
          lineItemsToInsert.push({
            category: "rent",
            description:
              daysOccupied === daysInMonth
                ? `Bed ${seg.bedCode} full month (${input.billingCycle})`
                : `Bed ${seg.bedCode} prorated (${effStart} to ${effEnd}: ${daysOccupied}/${daysInMonth} days @ ₹${seg.agreedMonthlyRate}/mo)`,
            amount: fromPaise(proratedPaise),
          });
        }

        if (subtotalPaise <= 0) continue;

        const override = discountOverrideMap.get(stayId);
        const rawDiscountPaise = override
          ? toPaise(override.amount)
          : toPaise(info.stayDiscountAmount);
        const discountPaise = Math.min(subtotalPaise, Math.max(0, rawDiscountPaise));
        const discountReason =
          override?.reason ?? info.stayDiscountReason ?? "Stay discount";

        if (discountPaise > 0) {
          lineItemsToInsert.push({
            category: "discount",
            description: `Discount: ${discountReason}`,
            amount: fromPaise(-discountPaise),
          });
        }

        const totalPaise = Math.max(0, subtotalPaise - discountPaise);

        // Atomic per-organization sequential invoice number: INV-YYYY-NNNNNN
        const seqRows = await tx
          .insert(invoiceSequences)
          .values({
            organizationId: input.organizationId,
            fiscalYear,
            lastSeq: 1,
          })
          .onConflictDoUpdate({
            target: [invoiceSequences.organizationId, invoiceSequences.fiscalYear],
            set: { lastSeq: sql`${invoiceSequences.lastSeq} + 1` },
          })
          .returning({ lastSeq: invoiceSequences.lastSeq });

        const seq = seqRows[0]!.lastSeq;
        const invoiceNumber = `INV-${fiscalYear}-${String(seq).padStart(6, "0")}`;

        const inserted = await tx
          .insert(invoices)
          .values({
            organizationId: input.organizationId,
            propertyId: input.propertyId,
            stayId,
            invoiceNumber,
            billingCycle: input.billingCycle,
            status: totalPaise === 0 ? "paid" : "issued",
            subtotal: fromPaise(subtotalPaise),
            discountTotal: fromPaise(discountPaise),
            lateFeeTotal: "0.00",
            totalAmount: fromPaise(totalPaise),
            dueDate: input.dueDate,
          })
          .onConflictDoNothing()
          .returning({ id: invoices.id });

        const inv = inserted[0];
        if (!inv) continue;

        await tx.insert(invoiceLineItems).values(
          lineItemsToInsert.map((item) => ({
            organizationId: input.organizationId,
            invoiceId: inv.id,
            ...item,
          })),
        );

        if (totalPaise > 0) {
          await tx.insert(ledgerEntries).values({
            organizationId: input.organizationId,
            propertyId: input.propertyId,
            stayId,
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

  async applyOverdueLateFeesTx(input: {
    organizationId: string;
    propertyId: string;
    lateFeeAmount: string;
    asOfDate: string;
    actorId: string;
  }) {
    const db = getDb();
    const feePaise = toPaise(input.lateFeeAmount);

    return db.transaction(async (tx) => {
      const overdueCandidates = await tx
        .select()
        .from(invoices)
        .where(
          and(
            eq(invoices.organizationId, input.organizationId),
            eq(invoices.propertyId, input.propertyId),
            inArray(invoices.status, ["issued", "partially_paid"]),
            lt(invoices.dueDate, input.asOfDate),
            isNull(invoices.lateFeeAppliedAt),
          ),
        )
        .for("update");

      let updatedCount = 0;
      for (const inv of overdueCandidates) {
        const nextLateFeePaise = toPaise(inv.lateFeeTotal) + feePaise;
        const nextTotalPaise = toPaise(inv.totalAmount) + feePaise;

        await tx
          .update(invoices)
          .set({
            status: "overdue",
            lateFeeTotal: fromPaise(nextLateFeePaise),
            totalAmount: fromPaise(nextTotalPaise),
            lateFeeAppliedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(invoices.id, inv.id));

        if (feePaise > 0) {
          await tx.insert(invoiceLineItems).values({
            organizationId: input.organizationId,
            invoiceId: inv.id,
            category: "late_fee",
            description: `Late payment fee (past due ${inv.dueDate})`,
            amount: fromPaise(feePaise),
          });

          await tx.insert(ledgerEntries).values({
            organizationId: input.organizationId,
            propertyId: input.propertyId,
            stayId: inv.stayId,
            accountType: "receivable",
            entryType: "charge",
            amount: fromPaise(feePaise),
            referenceType: "invoice",
            referenceId: inv.id,
            description: `Overdue late fee on ${inv.invoiceNumber}`,
            createdBy: input.actorId,
          });
        }
        updatedCount++;
      }

      return { updatedCount };
    });
  }
}
