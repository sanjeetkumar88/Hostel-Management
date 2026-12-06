import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDb, getPool } from "@/infrastructure/database/connection";
import {
  bedAllocations,
  beds,
  billingRuns,
  blocks,
  buildings,
  checkoutNotices,
  depositSettlements,
  floors,
  invoiceLineItems,
  invoices,
  invoiceSequences,
  ledgerEntries,
  organizations,
  paymentAllocations,
  payments,
  properties,
  residents,
  rooms,
  roomTypes,
  stays,
  webhookEvents,
} from "@/infrastructure/database/schema";
import { AllocationRepository } from "@/modules/allocations/repositories/allocation.repository";
import { BillingRepository } from "@/modules/billing/repositories/billing.repository";
import { PaymentRepository } from "@/modules/payments/repositories/payment.repository";
import { PropertyRepository } from "@/modules/properties/repositories/property.repository";
import { SettlementRepository } from "@/modules/settlements/repositories/settlement.repository";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("PostgreSQL Critical Invariants (Integration)", () => {
  const db = getDb();
  const orgAId = crypto.randomUUID();
  const orgBId = crypto.randomUUID();
  const actorId = crypto.randomUUID();
  let propAId = "";
  let propBId = "";
  let bed1Id = "";
  let bed2Id = "";
  let resident1Id = "";
  let resident2Id = "";
  let stay2Id = "";

  beforeAll(async () => {
    await db.insert(organizations).values([
      { id: orgAId, name: `Integration Org A ${orgAId.slice(0, 6)}`, mode: "private_hostel" },
      { id: orgBId, name: `Integration Org B ${orgBId.slice(0, 6)}`, mode: "private_hostel" },
    ]);

    const [pA] = await db
      .insert(properties)
      .values({
        organizationId: orgAId,
        name: "Prop A",
        code: `PA-${orgAId.slice(0, 4)}`,
        address: "100 MG Road, Bengaluru, Karnataka",
      })
      .returning();
    const [pB] = await db
      .insert(properties)
      .values({
        organizationId: orgBId,
        name: "Prop B",
        code: `PB-${orgBId.slice(0, 4)}`,
        address: "200 FC Road, Pune, Maharashtra",
      })
      .returning();
    propAId = pA!.id;
    propBId = pB!.id;

    const [bldg] = await db
      .insert(buildings)
      .values({ organizationId: orgAId, propertyId: propAId, name: "Main", sortOrder: 0 })
      .returning();
    const [blk] = await db
      .insert(blocks)
      .values({ organizationId: orgAId, propertyId: propAId, buildingId: bldg!.id, name: "East", sortOrder: 0 })
      .returning();
    const [flr] = await db
      .insert(floors)
      .values({ organizationId: orgAId, propertyId: propAId, buildingId: bldg!.id, name: "1st", sortOrder: 1 })
      .returning();
    const [rt] = await db
      .insert(roomTypes)
      .values({ organizationId: orgAId, propertyId: propAId, name: "2-Share", defaultCapacity: 2, baseMonthlyRate: "9000.00" })
      .returning();
    const [rm] = await db
      .insert(rooms)
      .values({
        organizationId: orgAId,
        propertyId: propAId,
        floorId: flr!.id,
        blockId: blk!.id,
        roomTypeId: rt!.id,
        roomNumber: "101",
        physicalCapacity: 2,
        baseMonthlyRate: "9000.00",
      })
      .returning();

    const [b1, b2] = await db
      .insert(beds)
      .values([
        { organizationId: orgAId, propertyId: propAId, roomId: rm!.id, bedCode: "101-A", status: "vacant", isSellable: true, monthlyRate: "9000.00" },
        { organizationId: orgAId, propertyId: propAId, roomId: rm!.id, bedCode: "101-B", status: "vacant", isSellable: true, monthlyRate: "9000.00" },
      ])
      .returning();
    bed1Id = b1!.id;
    bed2Id = b2!.id;

    const [r1, r2] = await db
      .insert(residents)
      .values([
        { organizationId: orgAId, propertyId: propAId, fullName: "Race One", phone: "9000000001", emergencyContactName: "EC1", emergencyContactPhone: "9000000002" },
        { organizationId: orgAId, propertyId: propAId, fullName: "Race Two", phone: "9000000003", emergencyContactName: "EC2", emergencyContactPhone: "9000000004" },
      ])
      .returning();
    resident1Id = r1!.id;
    resident2Id = r2!.id;
  });

  afterAll(async () => {
    // Clean up synthetic test data in reverse FK order
    for (const orgId of [orgAId, orgBId]) {
      await db.delete(paymentAllocations).where(eq(paymentAllocations.organizationId, orgId));
      await db.delete(payments).where(eq(payments.organizationId, orgId));
      await db.delete(ledgerEntries).where(eq(ledgerEntries.organizationId, orgId));
      await db.delete(invoiceLineItems).where(eq(invoiceLineItems.organizationId, orgId));
      await db.delete(invoices).where(eq(invoices.organizationId, orgId));
      await db.delete(invoiceSequences).where(eq(invoiceSequences.organizationId, orgId));
      await db.delete(billingRuns).where(eq(billingRuns.organizationId, orgId));
      await db.delete(depositSettlements).where(eq(depositSettlements.organizationId, orgId));
      await db.delete(checkoutNotices).where(eq(checkoutNotices.organizationId, orgId));
      await db.delete(bedAllocations).where(eq(bedAllocations.organizationId, orgId));
      await db.delete(stays).where(eq(stays.organizationId, orgId));
      await db.delete(residents).where(eq(residents.organizationId, orgId));
      await db.delete(beds).where(eq(beds.organizationId, orgId));
      await db.delete(rooms).where(eq(rooms.organizationId, orgId));
      await db.delete(roomTypes).where(eq(roomTypes.organizationId, orgId));
      await db.delete(floors).where(eq(floors.organizationId, orgId));
      await db.delete(blocks).where(eq(blocks.organizationId, orgId));
      await db.delete(buildings).where(eq(buildings.organizationId, orgId));
      await db.delete(properties).where(eq(properties.organizationId, orgId));
      await db.delete(organizations).where(eq(organizations.id, orgId));
    }
    await db.delete(webhookEvents).where(eq(webhookEvents.providerEventId, `evt_${orgAId}`));
    await getPool().end();
  });

  it("1. prevents concurrent double-booking on the same bed (exactly one wins)", async () => {
    const repo = new AllocationRepository();
    const results = await Promise.allSettled([
      repo.allocateBedTx({
        organizationId: orgAId,
        propertyId: propAId,
        residentId: resident1Id,
        bedId: bed1Id,
        mode: "assign",
        startDate: "2026-12-01",
        agreedMonthlyRate: "9000.00",
        securityDepositAgreed: "10000.00",
        holdHours: 48,
      }),
      repo.allocateBedTx({
        organizationId: orgAId,
        propertyId: propAId,
        residentId: resident2Id,
        bedId: bed1Id,
        mode: "assign",
        startDate: "2026-12-01",
        agreedMonthlyRate: "9000.00",
        securityDepositAgreed: "10000.00",
        holdHours: 48,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
  });

  it("2. enforces cross-tenant isolation (Org A cannot read Org B property)", async () => {
    const propRepo = new PropertyRepository();
    const crossRead = await propRepo.findById(orgAId, propBId);
    expect(crossRead).toBeNull();
  });

  it("3. runs billing cycle idempotently with sequential invoice numbers and proration", async () => {
    const allocRepo = new AllocationRepository();
    const { stay } = await allocRepo.allocateBedTx({
      organizationId: orgAId,
      propertyId: propAId,
      residentId: resident2Id,
      bedId: bed2Id,
      mode: "assign",
      startDate: "2026-12-17",
      agreedMonthlyRate: "9300.00",
      securityDepositAgreed: "10000.00",
      holdHours: 48,
    });
    stay2Id = stay.id;

    const billingRepo = new BillingRepository();
    const first = await billingRepo.runCycleTx({
      organizationId: orgAId,
      propertyId: propAId,
      billingCycle: "2026-12",
      dueDate: "2026-12-25",
      startedBy: actorId,
    });
    expect(first.invoicesCreated).toBe(2);

    const second = await billingRepo.runCycleTx({
      organizationId: orgAId,
      propertyId: propAId,
      billingCycle: "2026-12",
      dueDate: "2026-12-25",
      startedBy: actorId,
    });
    expect(second.invoicesCreated).toBe(0);

    const invs = await billingRepo.listInvoices({
      organizationId: orgAId,
      propertyScopeType: "all",
      authorizedPropertyIds: [],
      propertyId: propAId,
      page: 1,
      limit: 10,
    });
    expect(invs.items.some((i) => i.invoiceNumber === "INV-2026-000001")).toBe(true);
    expect(invs.items.some((i) => i.invoiceNumber === "INV-2026-000002")).toBe(true);
  });

  it("4. deduplicates duplicate payment webhooks", async () => {
    const paymentRepo = new PaymentRepository();
    const orderId = `ord_test_${orgAId.slice(0, 8)}`;
    await paymentRepo.createPendingOnlinePayment({
      organizationId: orgAId,
      propertyId: propAId,
      stayId: stay2Id,
      mode: "upi_online",
      amount: "1000.00",
      provider: "razorpay",
      providerOrderId: orderId,
    });

    const first = await paymentRepo.processWebhookEventTx({
      provider: "razorpay",
      eventId: `evt_${orgAId}`,
      eventType: "payment.captured",
      providerOrderId: orderId,
      providerPaymentId: `pay_${orgAId.slice(0, 8)}`,
      rawPayload: {},
    });
    expect(first.duplicate).toBe(false);

    const second = await paymentRepo.processWebhookEventTx({
      provider: "razorpay",
      eventId: `evt_${orgAId}`,
      eventType: "payment.captured",
      providerOrderId: orderId,
      providerPaymentId: `pay_${orgAId.slice(0, 8)}`,
      rawPayload: {},
    });
    expect(second.duplicate).toBe(true);
  });

  it("5. blocks refund exceeding collected deposit and blocks duplicate settlement", async () => {
    const settlementRepo = new SettlementRepository();
    const notice = await settlementRepo.createCheckoutNoticeTx({
      organizationId: orgAId,
      stayId: stay2Id,
      noticeDate: "2026-12-20",
      plannedExitDate: "2026-12-20",
      actorId,
    });

    // Collected deposit is 0.00 (no fallback to agreed 10,000.00) -> refund of 100.00 must fail
    await expect(
      settlementRepo.settleCheckoutTx({
        organizationId: orgAId,
        checkoutNoticeId: notice.id,
        damageDeducted: "0.00",
        refundAmount: "100.00",
        refundMode: "cash",
        actualExitDate: "2026-12-20",
        approvedBy: actorId,
      }),
    ).rejects.toThrow();

    // Settling with 0.00 refund succeeds
    const settled = await settlementRepo.settleCheckoutTx({
      organizationId: orgAId,
      checkoutNoticeId: notice.id,
      damageDeducted: "0.00",
      refundAmount: "0.00",
      refundMode: "cash",
      actualExitDate: "2026-12-20",
      approvedBy: actorId,
    });
    expect(settled.refundStatus).toBe("completed");

    // Second settlement attempt must fail
    await expect(
      settlementRepo.settleCheckoutTx({
        organizationId: orgAId,
        checkoutNoticeId: notice.id,
        damageDeducted: "0.00",
        refundAmount: "0.00",
        refundMode: "cash",
        actualExitDate: "2026-12-20",
        approvedBy: actorId,
      }),
    ).rejects.toThrow();
  });
});
