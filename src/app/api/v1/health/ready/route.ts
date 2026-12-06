import { NextResponse } from "next/server";
import { getPool } from "@/infrastructure/database/connection";
import { logger } from "@/config/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getPool().query("SELECT 1");

    return NextResponse.json(
      {
        success: true,
        message: "Service is ready",
        data: { database: "ok" },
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
