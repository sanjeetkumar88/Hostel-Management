import crypto from "node:crypto";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import {
  invoices,
  ledgerEntries,
  paymentAllocations,
  payments,
  residents,
  stays,
  webhookEvents,
} from "@/infrastructure/database/schema";
import { fromPaise, toPaise } from "@/modules/billing/domain/money";
import { BusinessRuleError, NotFoundError } from "@/shared/errors/app-error";

export class PaymentRepository {
  async list(input: {
    organizationId: string;
    propertyScopeType: "all" | "selected";
    authorizedPropertyIds: string[];
    propertyId?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const db = getDb();
    const conditions = [eq(payments.organizationId, input.organizationId)];

    if (input.propertyId) {
      conditions.push(eq(payments.propertyId, input.propertyId));
    } else if (input.propertyScopeType === "selected") {
      if (input.authorizedPropertyIds.length === 0) return { items: [], total: 0 };
      conditions.push(inArray(payments.propertyId, input.authorizedPropertyIds));
    }
    if (input.status) {
      conditions.push(eq(payments.status, input.status));
    }

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select({
          id: payments.id,
          stayId: payments.stayId,
          propertyId: payments.propertyId,
          mode: payments.mode,
          amount: payments.amount,
          status: payments.status,
          receiptNumber: payments.receiptNumber,
          residentName: residents.fullName,
          createdAt: payments.createdAt,
        })
        .from(payments)
        .innerJoin(stays, eq(payments.stayId, stays.id))
        .innerJoin(residents, eq(stays.residentId, residents.id))
        .where(where)
        .orderBy(desc(payments.createdAt))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(payments)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async findById(organizationId: string, paymentId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(payments)
      .where(and(eq(payments.organizationId, organizationId), eq(payments.id, paymentId)))
      .limit(1);
    return rows[0] ?? null;
  }

  async findStay(organizationId: string, stayId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(stays)
      .where(and(eq(stays.organizationId, organizationId), eq(stays.id, stayId)))
      .limit(1);
    return rows[0] ?? null;
  }

  async createPendingOnlinePayment(input: {
    organizationId: string;
    propertyId: string;
    stayId: string;
    mode: string;
    amount: string;
    provider: string;
    providerOrderId: string;
  }) {
    const db = getDb();
    const [created] = await db
      .insert(payments)
      .values({
        organizationId: input.organizationId,
        propertyId: input.propertyId,
        stayId: input.stayId,
        mode: input.mode,
        amount: input.amount,
        status: "pending",
        provider: input.provider,
        providerOrderId: input.providerOrderId,
      })
      .returning();
    if (!created) throw new Error("Failed to create pending payment");
    return created;
  }

  async processWebhookEventTx(input: {
    provider: string;
    eventId: string;
    eventType: "payment.captured" | "payment.failed";
    providerOrderId: string;
    providerPaymentId: string;
    rawPayload: Record<string, unknown>;
  }) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const insertedEvents = await tx
        .insert(webhookEvents)
        .values({
          provider: input.provider,
          providerEventId: input.eventId,
          eventType: input.eventType,
          payload: input.rawPayload,
        })
        .onConflictDoNothing()
        .returning({ id: webhookEvents.id });

      if (!insertedEvents[0]) {
        return { duplicate: true, paymentId: null };
      }

      const lockedPayments = await tx
        .select()
        .from(payments)
        .where(
          and(
            eq(payments.provider, input.provider),
            eq(payments.providerOrderId, input.providerOrderId),
          ),
        )
        .for("update");

      const payment = lockedPayments[0];
      if (!payment) {
        throw new NotFoundError("Payment order not found for webhook");
      }

      if (payment.status === "captured") {
        return { duplicate: true, paymentId: payment.id };
      }

      if (input.eventType === "payment.failed") {
        await tx
          .update(payments)
          .set({ status: "failed", providerPaymentId: input.providerPaymentId, updatedAt: new Date() })
          .where(eq(payments.id, payment.id));
        return { duplicate: false, paymentId: payment.id, status: "failed" as const };
      }

      const receiptNumber = `RCPT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      await tx
        .update(payments)
        .set({
          status: "captured",
          providerPaymentId: input.providerPaymentId,
          receiptNumber,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));

      await this.allocateAndPostLedgerTx(tx, {
        organizationId: payment.organizationId,
        propertyId: payment.propertyId,
        stayId: payment.stayId,
        paymentId: payment.id,
        amountPaise: toPaise(payment.amount),
        accountType: "receivable",
        receiptNumber,
        actorId: payment.stayId,
      });

      return { duplicate: false, paymentId: payment.id, status: "captured" as const };
    });
  }

  async recordOfflinePaymentTx(input: {
    organizationId: string;
    propertyId: string;
    stayId: string;
    mode: string;
    amount: string;
    accountType: "receivable" | "deposit_liability";
    proofS3Key?: string;
    autoApprove: boolean;
    actorId: string;
  }) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const receiptNumber = input.autoApprove
        ? `RCPT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
        : null;

      const [created] = await tx
        .insert(payments)
        .values({
          organizationId: input.organizationId,
          propertyId: input.propertyId,
          stayId: input.stayId,
          mode: input.mode,
          amount: input.amount,
          status: input.autoApprove ? "captured" : "pending_approval",
          proofS3Key: input.proofS3Key ?? null,
          receiptNumber,
          approvedBy: input.autoApprove ? input.actorId : null,
        })
        .returning();

      if (!created) throw new Error("Failed to record offline payment");

      if (input.autoApprove && receiptNumber) {
        await this.allocateAndPostLedgerTx(tx, {
          organizationId: input.organizationId,
          propertyId: input.propertyId,
          stayId: input.stayId,
          paymentId: created.id,
          amountPaise: toPaise(input.amount),
          accountType: input.accountType,
          receiptNumber,
          actorId: input.actorId,
        });
      }

      return created;
    });
  }

  async approveOfflinePaymentTx(organizationId: string, paymentId: string, actorId: string) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const locked = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.organizationId, organizationId), eq(payments.id, paymentId)))
        .for("update");

      const payment = locked[0];
      if (!payment) throw new NotFoundError("Payment not found");
      if (payment.status !== "pending_approval") {
        throw new BusinessRuleError(`Payment is already in status '${payment.status}'`);
      }

      const receiptNumber = `RCPT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const [updated] = await tx
        .update(payments)
        .set({
          status: "captured",
          receiptNumber,
          approvedBy: actorId,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id))
        .returning();

      await this.allocateAndPostLedgerTx(tx, {
        organizationId: payment.organizationId,
        propertyId: payment.propertyId,
        stayId: payment.stayId,
        paymentId: payment.id,
        amountPaise: toPaise(payment.amount),
        accountType: "receivable",
        receiptNumber,
        actorId,
      });

      return updated!;
    });
  }

  private async allocateAndPostLedgerTx(
    tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
    input: {
      organizationId: string;
      propertyId: string;
      stayId: string;
      paymentId: string;
      amountPaise: number;
      accountType: "receivable" | "deposit_liability";
      receiptNumber: string;
      actorId: string;
    },
  ) {
    if (input.accountType === "deposit_liability") {
      await tx.insert(ledgerEntries).values({
        organizationId: input.organizationId,
        propertyId: input.propertyId,
        stayId: input.stayId,
        accountType: "deposit_liability",
        entryType: "deposit_received",
        amount: fromPaise(input.amountPaise),
        referenceType: "payment",
        referenceId: input.paymentId,
        description: `Security deposit received (${input.receiptNumber})`,
        createdBy: input.actorId,
      });
      return;
    }

    // Allocate receivable payment to oldest open invoices (FIFO)
    let remainingPaise = input.amountPaise;
    const openInvoices = await tx
      .select()
      .from(invoices)
      .where(
        and(
          eq(invoices.organizationId, input.organizationId),
          eq(invoices.stayId, input.stayId),
          inArray(invoices.status, ["issued", "partially_paid"]),
        ),
      )
      .orderBy(asc(invoices.dueDate), asc(invoices.createdAt))
      .for("update");

    for (const inv of openInvoices) {
      if (remainingPaise <= 0) break;
      const totalPaise = toPaise(inv.totalAmount);
      const paidPaise = toPaise(inv.paidAmount);
      const unpaidPaise = Math.max(0, totalPaise - paidPaise);
      if (unpaidPaise === 0) continue;

      const allocPaise = Math.min(remainingPaise, unpaidPaise);
      const nextPaidPaise = paidPaise + allocPaise;
      const nextStatus = nextPaidPaise >= totalPaise ? "paid" : "partially_paid";

      await tx.insert(paymentAllocations).values({
        organizationId: input.organizationId,
        paymentId: input.paymentId,
        invoiceId: inv.id,
        allocatedAmount: fromPaise(allocPaise),
      });

      await tx
        .update(invoices)
        .set({
          paidAmount: fromPaise(nextPaidPaise),
          status: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, inv.id));

      remainingPaise -= allocPaise;
    }

    await tx.insert(ledgerEntries).values({
      organizationId: input.organizationId,
      propertyId: input.propertyId,
      stayId: input.stayId,
      accountType: "receivable",
      entryType: "payment",
      amount: fromPaise(input.amountPaise),
      referenceType: "payment",
      referenceId: input.paymentId,
      description: `Payment received (${input.receiptNumber})`,
      createdBy: input.actorId,
    });
  }
}
