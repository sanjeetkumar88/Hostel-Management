import { NextRequest } from "next/server";
import { importController } from "@/modules/imports";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ batchId: string }> },
) {
  const { batchId } = await context.params;
  return importController.commit(req, batchId);
}
