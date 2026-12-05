import { NextRequest } from "next/server";
import { settlementController } from "@/modules/settlements";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return settlementController.settle(req, id);
}
