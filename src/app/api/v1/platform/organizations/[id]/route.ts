import { NextRequest } from "next/server";
import { platformController } from "@/modules/platform";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return platformController.update(req, id);
}
