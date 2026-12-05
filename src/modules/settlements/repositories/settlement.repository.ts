import { and, eq } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import {
  bedAllocations,
  beds,
  checkoutNotices,
  depositSettlements,
  ledgerEntries,
  properties,
  stays,
} from "@/infrastructure/database/schema";
import {
  calculateRefundableBalancePaise,
  fromPaise,
  toPaise,
} from "@/modules/billing/domain/money";
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from "@/shared/errors/app-error";

export class SettlementRepository {
  async createCheckoutNoticeTx(input: {
    organizationId: string;
    stayId: string;
    noticeDate: string;
    plannedExitDate?: string;
    actorId: string;
  }) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const stayRows = await tx
        .select()
        .from(stays)
        .where(and(eq(stays.organizationId, input.organizationId), eq(stays.id, input.stayId)))
        .for("update");

      const stay = stayRows[0];
      if (!stay) throw new NotFoundError("Stay not found");
      if (stay.status !== "checked_in") {
        throw new BusinessRuleError(`Cannot submit checkout notice from status '${stay.status}'`);
      }

      const [prop] = await tx
        .select({ noticePeriodDays: properties.noticePeriodDays })
        .from(properties)
        .where(eq(properties.id, stay.propertyId))
        .limit(1);

      let computedExitDate = input.plannedExitDate;
      if (!computedExitDate) {
        const d = new Date(`${input.noticeDate}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() + (prop?.noticePeriodDays ?? 30));
        computedExitDate = d.toISOString().slice(0, 10);
      }

      const inserted = await tx
        .insert(checkoutNotices)
        .values({
          organizationId: input.organizationId,
          propertyId: stay.propertyId,
          stayId: stay.id,
          noticeDate: input.noticeDate,
          plannedExitDate: computedExitDate,
          status: "submitted",
          createdBy: input.actorId,
        })
        .onConflictDoNothing()
        .returning();

      if (!inserted[0]) {
        throw new ConflictError("DUPLICATE_RESOURCE", "Checkout notice already exists for this stay");
      }

      await tx
        .update(stays)
        .set({
          status: "notice_given",
          expectedExitDate: computedExitDate,
          updatedAt: new Date(),
        })
        .where(eq(stays.id, stay.id));

      return inserted[0];
    });
  }

  async settleCheckoutTx(input: {
    organizationId: string;
    checkoutNoticeId: string;
    damageDeducted: string;
    refundAmount: string;
    refundMode: string;
    actualExitDate: string;
    approvedBy: string;
  }) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const noticeRows = await tx
        .select()
        .from(checkoutNotices)
        .where(
          and(
            eq(checkoutNotices.organizationId, input.organizationId),
            eq(checkoutNotices.id, input.checkoutNoticeId),
          ),
        )
        .for("update");

      const notice = noticeRows[0];
      if (!notice) throw new NotFoundError("Checkout notice not found");
      if (notice.status === "settled") {
        throw new ConflictError("DUPLICATE_RESOURCE", "Checkout has already been settled");
      }

      const stayRows = await tx
        .select()
        .from(stays)
        .where(and(eq(stays.organizationId, input.organizationId), eq(stays.id, notice.stayId)))
        .for("update");

      const stay = stayRows[0];
      if (!stay) throw new NotFoundError("Stay not found");

      // Compute unpaid dues and deposit held from append-only ledger
      const ledgerRows = await tx
        .select()
        .from(ledgerEntries)
        .where(
          and(eq(ledgerEntries.organizationId, input.organizationId), eq(ledgerEntries.stayId, stay.id)),
        );

      let chargesPaise = 0;
      let paymentsPaise = 0;
      let depositHeldPaise = 0;

      for (const e of ledgerRows) {
        const amt = toPaise(e.amount);
        if (e.accountType === "receivable") {
          if (e.entryType === "charge" || e.entryType === "opening_balance") chargesPaise += amt;
          else if (e.entryType === "payment" || e.entryType === "adjustment") paymentsPaise += amt;
        } else if (e.accountType === "deposit_liability") {
          if (e.entryType === "deposit_received") depositHeldPaise += amt;
          else if (e.entryType === "deduction" || e.entryType === "refund") depositHeldPaise -= amt;
        }
      }

      // Fallback to agreed deposit if deposit_received wasn't separately posted yet
      if (depositHeldPaise === 0 && toPaise(stay.securityDepositAgreed) > 0) {
        depositHeldPaise = toPaise(stay.securityDepositAgreed);
      }

      const unpaidDuesPaise = Math.max(0, chargesPaise - paymentsPaise);
      const damageDeductedPaise = toPaise(input.damageDeducted);
      const refundAmountPaise = toPaise(input.refundAmount);

      const refundablePaise = calculateRefundableBalancePaise({
        depositHeldPaise,
        unpaidDuesPaise,
        damageDeductedPaise,
      });

      if (refundAmountPaise > refundablePaise) {
        throw new BusinessRuleError(
          `Refund amount (${fromPaise(refundAmountPaise)}) exceeds refundable balance (${fromPaise(refundablePaise)})`,
        );
      }

      const [settlement] = await tx
        .insert(depositSettlements)
        .values({
          organizationId: input.organizationId,
          propertyId: stay.propertyId,
          stayId: stay.id,
          checkoutNoticeId: notice.id,
          depositHeld: fromPaise(depositHeldPaise),
          duesDeducted: fromPaise(unpaidDuesPaise),
          damageDeducted: fromPaise(damageDeductedPaise),
          refundableAmount: fromPaise(refundablePaise),
          refundAmount: fromPaise(refundAmountPaise),
          refundMode: input.refundMode,
          refundStatus: "completed",
          approvedBy: input.approvedBy,
        })
        .returning();

      if (unpaidDuesPaise > 0) {
        await tx.insert(ledgerEntries).values({
          organizationId: input.organizationId,
          propertyId: stay.propertyId,
          stayId: stay.id,
          accountType: "deposit_liability",
          entryType: "deduction",
          amount: fromPaise(unpaidDuesPaise),
          referenceType: "settlement",
          referenceId: settlement!.id,
          description: "Unpaid dues adjusted from security deposit",
          createdBy: input.approvedBy,
        });
      }

      if (damageDeductedPaise > 0) {
        await tx.insert(ledgerEntries).values({
          organizationId: input.organizationId,
          propertyId: stay.propertyId,
          stayId: stay.id,
          accountType: "deposit_liability",
          entryType: "deduction",
          amount: fromPaise(damageDeductedPaise),
          referenceType: "settlement",
          referenceId: settlement!.id,
          description: "Authorized damage deduction from security deposit",
          createdBy: input.approvedBy,
        });
      }

      if (refundAmountPaise > 0) {
        await tx.insert(ledgerEntries).values({
          organizationId: input.organizationId,
          propertyId: stay.propertyId,
          stayId: stay.id,
          accountType: "deposit_liability",
          entryType: "refund",
          amount: fromPaise(refundAmountPaise),
          referenceType: "settlement",
          referenceId: settlement!.id,
          description: `Deposit refund via ${input.refundMode}`,
          createdBy: input.approvedBy,
        });
      }

      // Close active bed allocation and release bed to cleaning on physical exit
      const closedAllocs = await tx
        .update(bedAllocations)
        .set({
          status: "closed",
          endDate: input.actualExitDate,
          updatedAt: new Date(),
        })
        .where(and(eq(bedAllocations.stayId, stay.id), eq(bedAllocations.status, "active")))
        .returning({ bedId: bedAllocations.bedId });

      if (closedAllocs[0]) {
        await tx
          .update(beds)
          .set({ status: "cleaning", isSellable: false, updatedAt: new Date() })
          .where(eq(beds.id, closedAllocs[0].bedId));
      }

      await tx
        .update(stays)
        .set({
          status: "checked_out",
          actualExitDate: input.actualExitDate,
          updatedAt: new Date(),
        })
        .where(eq(stays.id, stay.id));

      await tx
        .update(checkoutNotices)
        .set({ status: "settled", updatedAt: new Date() })
        .where(eq(checkoutNotices.id, notice.id));

      return settlement!;
    });
  }
}
