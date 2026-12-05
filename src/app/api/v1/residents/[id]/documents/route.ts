import { NextRequest } from "next/server";
import { residentController } from "@/modules/residents";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return residentController.registerDocument(req, id);
}
