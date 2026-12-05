import { NextRequest } from "next/server";
import { importController } from "@/modules/imports";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return importController.dryRunInventory(req);
}
