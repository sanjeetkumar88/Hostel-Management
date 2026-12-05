import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { expenses, invoices, ledgerEntries } from "@/infrastructure/database/schema";
import { fromPaise, toPaise } from "@/modules/billing/domain/money";

export class ExpenseRepository {
  async list(input: {
    organizationId: string;
    propertyScopeType: "all" | "selected";
    authorizedPropertyIds: string[];
    propertyId?: string;
    page: number;
    limit: number;
  }) {
    const db = getDb();
    const conditions = [eq(expenses.organizationId, input.organizationId)];

    if (input.propertyId) {
      conditions.push(eq(expenses.propertyId, input.propertyId));
    } else if (input.propertyScopeType === "selected") {
      if (input.authorizedPropertyIds.length === 0) return { items: [], total: 0 };
      conditions.push(inArray(expenses.propertyId, input.authorizedPropertyIds));
    }

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(expenses)
        .where(where)
        .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(expenses)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async create(input: {
    organizationId: string;
    propertyId: string;
    category: string;
    vendorName: string;
    amount: string;
    expenseDate: string;
    receiptS3Key?: string;
    notes?: string;
    recordedBy: string;
  }) {
    const db = getDb();
    const [created] = await db
      .insert(expenses)
      .values({
        organizationId: input.organizationId,
        propertyId: input.propertyId,
        category: input.category,
        vendorName: input.vendorName,
        amount: input.amount,
        expenseDate: input.expenseDate,
        receiptS3Key: input.receiptS3Key ?? null,
        notes: input.notes ?? null,
        recordedBy: input.recordedBy,
      })
      .returning();
    if (!created) throw new Error("Failed to record expense");
    return created;
  }

  /** Computes finance summary, strictly excluding security deposits from revenue (FR-11). */
  async getFinanceSummary(organizationId: string, propertyId?: string) {
    const db = getDb();
    const invConds = [eq(invoices.organizationId, organizationId)];
    const expConds = [eq(expenses.organizationId, organizationId)];
    const ledConds = [eq(ledgerEntries.organizationId, organizationId)];

    if (propertyId) {
      invConds.push(eq(invoices.propertyId, propertyId));
      expConds.push(eq(expenses.propertyId, propertyId));
      ledConds.push(eq(ledgerEntries.propertyId, propertyId));
    }

    const [invRows, expRows, ledRows] = await Promise.all([
      db.select({ totalAmount: invoices.totalAmount, paidAmount: invoices.paidAmount }).from(invoices).where(and(...invConds)),
      db.select({ amount: expenses.amount }).from(expenses).where(and(...expConds)),
      db.select({ accountType: ledgerEntries.accountType, entryType: ledgerEntries.entryType, amount: ledgerEntries.amount }).from(ledgerEntries).where(and(...ledConds)),
    ]);

    let billedAccrualPaise = 0;
    let cashCollectionsPaise = 0;
    for (const inv of invRows) {
      billedAccrualPaise += toPaise(inv.totalAmount);
      cashCollectionsPaise += toPaise(inv.paidAmount);
    }

    let totalExpensesPaise = 0;
    for (const exp of expRows) {
      totalExpensesPaise += toPaise(exp.amount);
    }

    let depositLiabilityPaise = 0;
    for (const entry of ledRows) {
      if (entry.accountType === "deposit_liability") {
        const amt = toPaise(entry.amount);
        if (entry.entryType === "deposit_received") depositLiabilityPaise += amt;
        else if (entry.entryType === "deduction" || entry.entryType === "refund") depositLiabilityPaise -= amt;
      }
    }

    return {
      accrualRevenue: fromPaise(billedAccrualPaise),
      cashCollections: fromPaise(cashCollectionsPaise),
      overdueOrUnpaidDues: fromPaise(Math.max(0, billedAccrualPaise - cashCollectionsPaise)),
      totalExpenses: fromPaise(totalExpensesPaise),
      netOperatingCashflow: fromPaise(cashCollectionsPaise - totalExpensesPaise),
      depositLiabilityHeld: fromPaise(Math.max(0, depositLiabilityPaise)),
    };
  }
}
