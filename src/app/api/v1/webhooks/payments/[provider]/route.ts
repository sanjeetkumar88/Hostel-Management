import { NextRequest } from "next/server";
import { paymentController } from "@/modules/payments";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  return paymentController.webhook(req, provider);
}
