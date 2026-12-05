import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/infrastructure/database/connection";
import { idempotencyKeys } from "@/infrastructure/database/schema";
import type { AuthContext } from "@/shared/auth/session-context";
import { ConflictError } from "@/shared/errors/app-error";

export async function executeIdempotent<T>(
  req: NextRequest,
  ctx: AuthContext,
  endpoint: string,
  rawBody: unknown,
  handler: () => Promise<{ status: number; body: T }>,
): Promise<NextResponse> {
  const key = req.headers.get("idempotency-key")?.trim();
  if (!key) {
    const result = await handler();
    return NextResponse.json(result.body, { status: result.status });
  }

  const requestHash = crypto
    .createHash("sha256")
    .update(JSON.stringify(rawBody ?? {}))
    .digest("hex");

  const db = getDb();
  const existing = await db
    .select()
    .from(idempotencyKeys)
    .where(
      and(
        eq(idempotencyKeys.organizationId, ctx.organizationId),
        eq(idempotencyKeys.userId, ctx.userId),
        eq(idempotencyKeys.endpoint, endpoint),
        eq(idempotencyKeys.idempotencyKey, key),
      ),
    )
    .limit(1);

  const cached = existing[0];
  if (cached) {
    if (cached.requestHash !== requestHash) {
      throw new ConflictError(
        "IDEMPOTENCY_KEY_CONFLICT",
        "Idempotency-Key was already used with a different request payload",
      );
    }
    return NextResponse.json(cached.responseBody, { status: cached.statusCode });
  }

  const result = await handler();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await db
    .insert(idempotencyKeys)
    .values({
      organizationId: ctx.organizationId,
      userId: ctx.userId,
      endpoint,
      idempotencyKey: key,
      requestHash,
      statusCode: result.status,
      responseBody: result.body as Record<string, unknown>,
      expiresAt,
    })
    .onConflictDoNothing();

  return NextResponse.json(result.body, { status: result.status });
}
