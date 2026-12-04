import { NextResponse } from "next/server";
import { getPool } from "@/infrastructure/database/connection";
import { getRedis } from "@/infrastructure/cache/redis";
import { logger } from "@/config/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getPool().query("SELECT 1");
    const redis = getRedis();
    if (redis.status === "wait") {
      await redis.connect();
    }
    await redis.ping();

    return NextResponse.json(
      {
        success: true,
        message: "Service is ready",
        data: { database: "ok", redis: "ok" },
      },
      { status: 200 },
    );
  } catch (error) {
    logger.error({ err: error }, "Readiness check failed");
    return NextResponse.json(
      {
        success: false,
        message: "Service dependencies unavailable",
        error: { code: "SERVICE_UNAVAILABLE" },
      },
      { status: 503 },
    );
  }
}
