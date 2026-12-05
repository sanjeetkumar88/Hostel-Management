import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import {
  bedAllocations,
  beds,
  residents,
  stays,
} from "@/infrastructure/database/schema";
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from "@/shared/errors/app-error";

export class AllocationRepository {
  async list(input: {
    organizationId: string;
    propertyScopeType: "all" | "selected";
    authorizedPropertyIds: string[];
    propertyId?: string;
    page: number;
    limit: number;
  }) {
    const db = getDb();
    const conditions = [eq(bedAllocations.organizationId, input.organizationId)];

    if (input.propertyId) {
      conditions.push(eq(bedAllocations.propertyId, input.propertyId));
    } else if (input.propertyScopeType === "selected") {
      if (input.authorizedPropertyIds.length === 0) return { items: [], total: 0 };
      conditions.push(inArray(bedAllocations.propertyId, input.authorizedPropertyIds));
    }

    const where = and(...conditions);
    const offset = (input.page - 1) * input.limit;

    const [items, countRows] = await Promise.all([
      db
        .select({
          allocationId: bedAllocations.id,
          stayId: stays.id,
          stayStatus: stays.status,
          allocationStatus: bedAllocations.status,
          propertyId: bedAllocations.propertyId,
          residentId: residents.id,
          residentName: residents.fullName,
          residentPhone: residents.phone,
          bedId: beds.id,
          bedCode: beds.bedCode,
          startDate: bedAllocations.startDate,
          endDate: bedAllocations.endDate,
          agreedMonthlyRate: bedAllocations.agreedMonthlyRate,
        })
        .from(bedAllocations)
        .innerJoin(stays, eq(bedAllocations.stayId, stays.id))
        .innerJoin(residents, eq(stays.residentId, residents.id))
        .innerJoin(beds, eq(bedAllocations.bedId, beds.id))
        .where(where)
        .orderBy(desc(bedAllocations.createdAt))
        .limit(input.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(bedAllocations)
        .where(where),
    ]);

    return { items, total: countRows[0]?.count ?? 0 };
  }

  async allocateBedTx(input: {
    organizationId: string;
    propertyId: string;
    residentId: string;
    bedId: string;
    mode: "reserve" | "assign";
    startDate: string;
    agreedMonthlyRate: string;
    securityDepositAgreed: string;
    holdHours: number;
  }) {
    const db = getDb();
    try {
      return await db.transaction(async (tx) => {
        const resRows = await tx
          .select({ id: residents.id })
          .from(residents)
          .where(
            and(
              eq(residents.organizationId, input.organizationId),
              eq(residents.propertyId, input.propertyId),
              eq(residents.id, input.residentId),
            ),
          )
          .limit(1);
        if (!resRows[0]) {
          throw new NotFoundError("Resident not found in this property");
        }

        // Pessimistic row lock on target bed
        const lockedBeds = await tx
          .select()
          .from(beds)
          .where(
            and(
              eq(beds.organizationId, input.organizationId),
              eq(beds.propertyId, input.propertyId),
              eq(beds.id, input.bedId),
            ),
          )
          .for("update");

        const bed = lockedBeds[0];
        if (!bed) {
          throw new NotFoundError("Bed not found in this property");
        }
        if (bed.status !== "vacant" || !bed.isSellable) {
          throw new ConflictError("BED_NOT_AVAILABLE", `Bed '${bed.bedCode}' is not available (${bed.status})`);
        }

        const isDirectAssign = input.mode === "assign";
        const [stay] = await tx
          .insert(stays)
          .values({
            organizationId: input.organizationId,
            propertyId: input.propertyId,
            residentId: input.residentId,
            status: isDirectAssign ? "checked_in" : "reserved",
            checkInDate: isDirectAssign ? input.startDate : null,
            securityDepositAgreed: input.securityDepositAgreed,
            keysIssued: isDirectAssign,
            rulesAcknowledged: isDirectAssign,
          })
          .returning();

        if (!stay) throw new Error("Failed to create stay");

        const holdExpiresAt = isDirectAssign
          ? null
          : new Date(Date.now() + input.holdHours * 60 * 60 * 1000);

        const [allocation] = await tx
          .insert(bedAllocations)
          .values({
            organizationId: input.organizationId,
            propertyId: input.propertyId,
            stayId: stay.id,
            bedId: input.bedId,
            status: isDirectAssign ? "active" : "reserved",
            startDate: input.startDate,
            agreedMonthlyRate: input.agreedMonthlyRate,
            holdExpiresAt,
          })
          .returning();

        if (!allocation) throw new Error("Failed to create bed allocation");

        await tx
          .update(beds)
          .set({
            status: isDirectAssign ? "occupied" : "reserved",
            isSellable: false,
            updatedAt: new Date(),
          })
          .where(eq(beds.id, input.bedId));

        return { stay, allocation };
      });
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "code" in err && err.code === "23P01") {
        throw new ConflictError("BED_NOT_AVAILABLE", "Bed already has an overlapping stay");
      }
      throw err;
    }
  }

  async transferBedTx(input: {
    organizationId: string;
    allocationId: string;
    targetBedId: string;
    effectiveDate: string;
    newMonthlyRate?: string;
    reason: string;
  }) {
    const db = getDb();
    try {
      return await db.transaction(async (tx) => {
        const currentRows = await tx
          .select()
          .from(bedAllocations)
          .where(
            and(
              eq(bedAllocations.organizationId, input.organizationId),
              eq(bedAllocations.id, input.allocationId),
            ),
          )
          .limit(1);

        const current = currentRows[0];
        if (!current) {
          throw new NotFoundError("Allocation not found");
        }
        if (current.status !== "active") {
          throw new BusinessRuleError("Only active allocations can be transferred");
        }
        if (current.bedId === input.targetBedId) {
          throw new BusinessRuleError("Target bed must be different from current bed");
        }

        // Lock both beds in deterministic UUID order to avoid deadlocks
        const lockIds = [current.bedId, input.targetBedId].sort();
        const lockedBeds = await tx
          .select()
          .from(beds)
          .where(
            and(
              eq(beds.organizationId, input.organizationId),
              eq(beds.propertyId, current.propertyId),
              inArray(beds.id, lockIds),
            ),
          )
          .for("update");

        const targetBed = lockedBeds.find((b) => b.id === input.targetBedId);
        if (!targetBed) {
          throw new NotFoundError("Target bed not found in this property");
        }
        if (targetBed.status !== "vacant" || !targetBed.isSellable) {
          throw new ConflictError(
            "BED_NOT_AVAILABLE",
            `Target bed '${targetBed.bedCode}' is not available (${targetBed.status})`,
          );
        }

        await tx
          .update(bedAllocations)
          .set({
            status: "closed",
            endDate: input.effectiveDate,
            transferReason: input.reason,
            updatedAt: new Date(),
          })
          .where(eq(bedAllocations.id, current.id));

        await tx
          .update(beds)
          .set({
            status: "cleaning",
            isSellable: false,
            updatedAt: new Date(),
          })
          .where(eq(beds.id, current.bedId));

        const [nextAllocation] = await tx
          .insert(bedAllocations)
          .values({
            organizationId: input.organizationId,
            propertyId: current.propertyId,
            stayId: current.stayId,
            bedId: input.targetBedId,
            status: "active",
            startDate: input.effectiveDate,
            agreedMonthlyRate: input.newMonthlyRate ?? current.agreedMonthlyRate,
            transferReason: input.reason,
          })
          .returning();

        await tx
          .update(beds)
          .set({
            status: "occupied",
            isSellable: false,
            updatedAt: new Date(),
          })
          .where(eq(beds.id, input.targetBedId));

        return {
          propertyId: current.propertyId,
          closedAllocationId: current.id,
          newAllocation: nextAllocation!,
        };
      });
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "code" in err && err.code === "23P01") {
        throw new ConflictError("BED_NOT_AVAILABLE", "Target bed has an overlapping stay");
      }
      throw err;
    }
  }

  async checkInStayTx(input: {
    organizationId: string;
    stayId: string;
    checkInDate: string;
    keysIssued: boolean;
    rulesAcknowledged: boolean;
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
      if (stay.status !== "reserved") {
        throw new BusinessRuleError(`Cannot check in stay from status '${stay.status}'`);
      }

      const [updatedStay] = await tx
        .update(stays)
        .set({
          status: "checked_in",
          checkInDate: input.checkInDate,
          keysIssued: input.keysIssued,
          rulesAcknowledged: input.rulesAcknowledged,
          updatedAt: new Date(),
        })
        .where(eq(stays.id, stay.id))
        .returning();

      const allocRows = await tx
        .update(bedAllocations)
        .set({ status: "active", holdExpiresAt: null, updatedAt: new Date() })
        .where(and(eq(bedAllocations.stayId, stay.id), eq(bedAllocations.status, "reserved")))
        .returning({ bedId: bedAllocations.bedId });

      if (allocRows[0]) {
        await tx
          .update(beds)
          .set({ status: "occupied", isSellable: false, updatedAt: new Date() })
          .where(eq(beds.id, allocRows[0].bedId));
      }

      return updatedStay!;
    });
  }

  async cancelStayTx(organizationId: string, stayId: string) {
    const db = getDb();
    return db.transaction(async (tx) => {
      const stayRows = await tx
        .select()
        .from(stays)
        .where(and(eq(stays.organizationId, organizationId), eq(stays.id, stayId)))
        .for("update");

      const stay = stayRows[0];
      if (!stay) throw new NotFoundError("Stay not found");
      if (stay.status !== "reserved") {
        throw new BusinessRuleError("Only reserved stays can be cancelled");
      }

      const [updatedStay] = await tx
        .update(stays)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(eq(stays.id, stay.id))
        .returning();

      const allocRows = await tx
        .update(bedAllocations)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(and(eq(bedAllocations.stayId, stay.id), eq(bedAllocations.status, "reserved")))
        .returning({ bedId: bedAllocations.bedId });

      if (allocRows[0]) {
        await tx
          .update(beds)
          .set({ status: "vacant", isSellable: true, updatedAt: new Date() })
          .where(eq(beds.id, allocRows[0].bedId));
      }

      return updatedStay!;
    });
  }
}
