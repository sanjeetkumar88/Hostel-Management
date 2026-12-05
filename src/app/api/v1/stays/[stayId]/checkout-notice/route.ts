import { NextRequest } from "next/server";
import { settlementController } from "@/modules/settlements";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ stayId: string }> },
) {
  const { stayId } = await context.params;
  return settlementController.createNotice(req, stayId);
}
