import { NextRequest } from "next/server";
import { paymentController } from "@/modules/payments";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return paymentController.initiateOnline(req);
}
