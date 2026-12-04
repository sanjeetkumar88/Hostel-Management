import { NextRequest } from "next/server";
import { staffController } from "@/modules/staff";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  const { userId } = await context.params;
  return staffController.updateScope(req, userId);
}
