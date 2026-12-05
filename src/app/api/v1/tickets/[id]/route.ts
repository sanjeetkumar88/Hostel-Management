import { NextRequest } from "next/server";
import { maintenanceController } from "@/modules/maintenance";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return maintenanceController.update(req, id);
}
