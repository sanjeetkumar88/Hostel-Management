import { NextRequest } from "next/server";
import { propertyController } from "@/modules/properties";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return propertyController.addBuilding(req, id);
}
