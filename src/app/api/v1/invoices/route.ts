import { NextRequest } from "next/server";
import { billingController } from "@/modules/billing";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return billingController.listInvoices(req);
}
