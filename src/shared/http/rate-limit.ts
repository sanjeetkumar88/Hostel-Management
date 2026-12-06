import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/infrastructure/database/connection";
import { rateLimits } from "@/infrastructure/database/schema";
import { RateLimitError } from "@/shared/errors/app-error";

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * PostgreSQL-backed sliding/fixed window rate limiter with temporary lockout.
 */
export async function enforceRateLimit(input: {
  key: string;
  maxAttempts: number;
  windowSeconds: number;
  lockoutSeconds?: number;
}): Promise<void> {
  const db = getDb();
  const now = new Date();
  const lockoutSec = input.lockoutSeconds ?? input.windowSeconds;

  await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(rateLimits)
      .where(eq(rateLimits.key, input.key))
      .for("update");

    const record = rows[0];
    if (!record || record.windowResetAt <= now) {
      const nextReset = new Date(now.getTime() + input.windowSeconds * 1000);
      await tx
        .insert(rateLimits)
        .values({
          key: input.key,
          attempts: 1,
          windowResetAt: nextReset,
          lockedUntil: null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: {
            attempts: 1,
            windowResetAt: nextReset,
            lockedUntil: null,
            updatedAt: now,
          },
        });
      return;
    }

    if (record.lockedUntil && record.lockedUntil > now) {
      const retryAfter = Math.max(1, Math.ceil((record.lockedUntil.getTime() - now.getTime()) / 1000));
      throw new RateLimitError(retryAfter);
    }

    const nextAttempts = record.attempts + 1;
    if (nextAttempts > input.maxAttempts) {
      const lockedUntil = new Date(now.getTime() + lockoutSec * 1000);
      await tx
        .update(rateLimits)
        .set({ attempts: nextAttempts, lockedUntil, updatedAt: now })
        .where(eq(rateLimits.key, input.key));
      throw new RateLimitError(lockoutSec);
    }

    await tx
      .update(rateLimits)
      .set({ attempts: nextAttempts, updatedAt: now })
      .where(eq(rateLimits.key, input.key));
  });
}

export async function clearRateLimit(key: string): Promise<void> {
  const db = getDb();
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
}
