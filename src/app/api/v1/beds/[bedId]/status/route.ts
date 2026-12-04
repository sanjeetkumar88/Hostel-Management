import { NextRequest } from "next/server";
import { bedController } from "@/modules/beds";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ bedId: string }> },
) {
  const { bedId } = await context.params;
  return bedController.updateStatus(req, bedId);
}
