import { NextRequest } from "next/server";
import { maintenanceController } from "@/modules/maintenance";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return maintenanceController.list(req);
}

export async function POST(req: NextRequest) {
  return maintenanceController.create(req);
}
