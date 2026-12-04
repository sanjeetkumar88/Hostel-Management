import { NextRequest } from "next/server";
import { authController } from "@/modules/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return authController.register(req);
}
