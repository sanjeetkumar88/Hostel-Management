import { hash } from "@node-rs/argon2";
import { eq } from "drizzle-orm";
import { getDb, getPool } from "../src/infrastructure/database/connection";
import {
  bedAllocations,
  beds,
  blocks,
  buildings,
  floors,
  organizations,
  properties,
  residents,
  rooms,
  roomTypes,
  staffMemberships,
  stays,
  subscriptions,
  users,
} from "../src/infrastructure/database/schema";
import { BillingRepository } from "../src/modules/billing/repositories/billing.repository";
import { PaymentRepository } from "../src/modules/payments/repositories/payment.repository";
import { SettlementRepository } from "../src/modules/settlements/repositories/settlement.repository";

async function seedDemo() {
  const db = getDb();
  const orgName = "Sunrise Demo PG";

  const existingOrg = await db
    .select()
    .from(organizations)
    .where(eq(organizations.name, orgName))
    .limit(1);

  if (existingOrg[0]) {
    console.log("Demo organization 'Sunrise Demo PG' already seeded.");
    await getPool().end();
    return;
  }

  const [org] = await db
    .insert(organizations)
    .values({
      name: orgName,
      mode: "private_hostel",
      status: "active",
    })
    .returning();

  await db.insert(subscriptions).values({
    organizationId: org!.id,
    planCode: "growth",
    status: "active",
    propertyLimit: 3,
    bedLimit: 200,
  });

  const ownerHash = await hash("DemoOwner#2026!");
  const wardenHash = await hash("DemoWarden#2026!");
  const residentHash = await hash("DemoResident#2026!");

  const [ownerUser] = await db
    .insert(users)
    .values({
      organizationId: org!.id,
      email: "owner@sunrisedemo.in",
      phone: "9810000001",
      fullName: "Vikram Owner",
      passwordHash: ownerHash,
    })
    .returning();

  const [wardenUser] = await db
    .insert(users)
    .values({
      organizationId: org!.id,
      email: "warden@sunrisedemo.in",
      phone: "9810000002",
      fullName: "Ramesh Warden",
      passwordHash: wardenHash,
    })
    .returning();

  const [residentUser] = await db
    .insert(users)
    .values({
      organizationId: org!.id,
      email: "resident@sunrisedemo.in",
      phone: "9810000003",
      fullName: "Aarav Mehta",
      passwordHash: residentHash,
    })
    .returning();

  await db.insert(staffMemberships).values([
    { organizationId: org!.id, userId: ownerUser!.id, role: "owner", propertyScopeType: "all", propertyIds: [] },
    { organizationId: org!.id, userId: wardenUser!.id, role: "warden", propertyScopeType: "all", propertyIds: [] },
    { organizationId: org!.id, userId: residentUser!.id, role: "resident", propertyScopeType: "all", propertyIds: [] },
  ]);

  const [prop] = await db
    .insert(properties)
    .values({
      organizationId: org!.id,
      name: "Sunrise Koramangala",
      code: "SRK1",
      address: "42 5th Block, Koramangala, Bengaluru, Karnataka 560095",
    })
    .returning();

  const [bldg] = await db
    .insert(buildings)
    .values({ organizationId: org!.id, propertyId: prop!.id, name: "Main Wing", sortOrder: 0 })
    .returning();
  const [blk] = await db
    .insert(blocks)
    .values({ organizationId: org!.id, propertyId: prop!.id, buildingId: bldg!.id, name: "Wing A", sortOrder: 0 })
    .returning();
  const [flr] = await db
    .insert(floors)
    .values({ organizationId: org!.id, propertyId: prop!.id, buildingId: bldg!.id, name: "1st Floor", sortOrder: 1 })
    .returning();
  const [rt] = await db
    .insert(roomTypes)
    .values({ organizationId: org!.id, propertyId: prop!.id, name: "2-Sharing AC", defaultCapacity: 2, baseMonthlyRate: "9500.00" })
    .returning();
  const [room101] = await db
    .insert(rooms)
    .values({
      organizationId: org!.id,
      propertyId: prop!.id,
      floorId: flr!.id,
      blockId: blk!.id,
      roomTypeId: rt!.id,
      roomNumber: "101",
      physicalCapacity: 2,
      baseMonthlyRate: "9500.00",
    })
    .returning();

  const [bedA] = await db
    .insert(beds)
    .values({ organizationId: org!.id, propertyId: prop!.id, roomId: room101!.id, bedCode: "101-A", status: "occupied", isSellable: false, monthlyRate: "9500.00" })
    .returning();
  const [bedB] = await db
    .insert(beds)
    .values({ organizationId: org!.id, propertyId: prop!.id, roomId: room101!.id, bedCode: "101-B", status: "cleaning", isSellable: false, monthlyRate: "9500.00" })
    .returning();

  const [res1] = await db
    .insert(residents)
    .values({
      organizationId: org!.id,
      propertyId: prop!.id,
      userId: residentUser!.id,
      fullName: "Aarav Mehta",
      phone: "9810000003",
      email: "resident@sunrisedemo.in",
      emergencyContactName: "Suresh Mehta",
      emergencyContactPhone: "9810000010",
      kycStatus: "verified",
    })
    .returning();

  const [res2] = await db
    .insert(residents)
    .values({
      organizationId: org!.id,
      propertyId: prop!.id,
      fullName: "Rohan Verma",
      phone: "9810000004",
      email: "rohan@sunrisedemo.in",
      emergencyContactName: "Anil Verma",
      emergencyContactPhone: "9810000011",
      kycStatus: "verified",
    })
    .returning();

  const [stay1] = await db
    .insert(stays)
    .values({
      organizationId: org!.id,
      propertyId: prop!.id,
      residentId: res1!.id,
      status: "checked_in",
      checkInDate: "2026-12-01",
      securityDepositAgreed: "10000.00",
      keysIssued: true,
      rulesAcknowledged: true,
    })
    .returning();

  const [stay2] = await db
    .insert(stays)
    .values({
      organizationId: org!.id,
      propertyId: prop!.id,
      residentId: res2!.id,
      status: "checked_in",
      checkInDate: "2026-12-01",
      securityDepositAgreed: "10000.00",
      keysIssued: true,
      rulesAcknowledged: true,
    })
    .returning();

  await db.insert(bedAllocations).values([
    { organizationId: org!.id, propertyId: prop!.id, stayId: stay1!.id, bedId: bedA!.id, status: "active", startDate: "2026-12-01", agreedMonthlyRate: "9500.00" },
    { organizationId: org!.id, propertyId: prop!.id, stayId: stay2!.id, bedId: bedB!.id, status: "active", startDate: "2026-12-01", agreedMonthlyRate: "9500.00" },
  ]);

  const billingRepo = new BillingRepository();
  await billingRepo.runCycleTx({
    organizationId: org!.id,
    propertyId: prop!.id,
    billingCycle: "2026-12",
    dueDate: "2026-12-10",
    startedBy: ownerUser!.id,
  });

  const paymentRepo = new PaymentRepository();
  await paymentRepo.recordOfflinePaymentTx({
    organizationId: org!.id,
    propertyId: prop!.id,
    stayId: stay1!.id,
    mode: "cash",
    amount: "10000.00",
    accountType: "deposit_liability",
    autoApprove: true,
    actorId: ownerUser!.id,
  });
  await paymentRepo.recordOfflinePaymentTx({
    organizationId: org!.id,
    propertyId: prop!.id,
    stayId: stay1!.id,
    mode: "upi_offline",
    amount: "9500.00",
    accountType: "receivable",
    proofS3Key: "UTR-DEMO-9500",
    autoApprove: true,
    actorId: wardenUser!.id,
  });

  await paymentRepo.recordOfflinePaymentTx({
    organizationId: org!.id,
    propertyId: prop!.id,
    stayId: stay2!.id,
    mode: "cash",
    amount: "10000.00",
    accountType: "deposit_liability",
    autoApprove: true,
    actorId: ownerUser!.id,
  });

  const settlementRepo = new SettlementRepository();
  const notice = await settlementRepo.createCheckoutNoticeTx({
    organizationId: org!.id,
    stayId: stay2!.id,
    noticeDate: "2026-12-05",
    plannedExitDate: "2026-12-05",
    actorId: wardenUser!.id,
  });
  await settlementRepo.settleCheckoutTx({
    organizationId: org!.id,
    checkoutNoticeId: notice.id,
    damageDeducted: "500.00",
    refundAmount: "0.00",
    refundMode: "cash",
    actualExitDate: "2026-12-05",
    approvedBy: ownerUser!.id,
  });

  console.log("Seeded demo organization 'Sunrise Demo PG' successfully!");
  await getPool().end();
}

seedDemo().catch((err) => {
  console.error("Failed to seed demo org:", err);
  process.exit(1);
});
