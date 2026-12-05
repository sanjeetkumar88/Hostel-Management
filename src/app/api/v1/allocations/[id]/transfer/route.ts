import { NextRequest } from "next/server";
import { allocationController } from "@/modules/allocations";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return allocationController.transfer(req, id);
}
