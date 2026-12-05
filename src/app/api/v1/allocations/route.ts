import { NextRequest } from "next/server";
import { allocationController } from "@/modules/allocations";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return allocationController.list(req);
}

export async function POST(req: NextRequest) {
  return allocationController.allocate(req);
}
