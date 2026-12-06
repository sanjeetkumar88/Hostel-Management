import { NextRequest } from "next/server";
import { billingController } from "@/modules/billing";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return billingController.applyLateFees(req);
}
