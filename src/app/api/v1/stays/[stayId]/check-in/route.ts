import { NextRequest } from "next/server";
import { allocationController } from "@/modules/allocations";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ stayId: string }> },
) {
  const { stayId } = await context.params;
  return allocationController.checkIn(req, stayId);
}
