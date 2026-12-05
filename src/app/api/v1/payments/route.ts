import { NextRequest } from "next/server";
import { paymentController } from "@/modules/payments";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return paymentController.list(req);
}
