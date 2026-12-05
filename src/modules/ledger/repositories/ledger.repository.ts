import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { ledgerEntries, stays } from "@/infrastructure/database/schema";
import { fromPaise, toPaise } from "@/modules/billing/domain/money";

export class LedgerRepository {
  async getStay(organizationId: string, stayId: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(stays)
      .where(and(eq(stays.organizationId, organizationId), eq(stays.id, stayId)))
      .limit(1);
    return rows[0] ?? null;
  }

  async getStayLedger(organizationId: string, stayId: string) {
    const db = getDb();
    const entries = await db
      .select()
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.organizationId, organizationId), eq(ledgerEntries.stayId, stayId)))
      .orderBy(desc(ledgerEntries.createdAt));

    let chargesPaise = 0;
    let paymentsPaise = 0;
    let depositHeldPaise = 0;

    for (const e of entries) {
      const amt = toPaise(e.amount);
      if (e.accountType === "receivable") {
        if (e.entryType === "charge" || e.entryType === "opening_balance") {
          chargesPaise += amt;
        } else if (e.entryType === "payment" || e.entryType === "adjustment") {
          paymentsPaise += amt;
        }
      } else if (e.accountType === "deposit_liability") {
        if (e.entryType === "deposit_received") {
          depositHeldPaise += amt;
        } else if (e.entryType === "deduction" || e.entryType === "refund") {
          depositHeldPaise -= amt;
        }
      }
    }

    return {
      entries,
      summary: {
        totalCharges: fromPaise(chargesPaise),
        totalPayments: fromPaise(paymentsPaise),
        netReceivableDue: fromPaise(Math.max(0, chargesPaise - paymentsPaise)),
        depositHeld: fromPaise(Math.max(0, depositHeldPaise)),
      },
    };
  }
}
