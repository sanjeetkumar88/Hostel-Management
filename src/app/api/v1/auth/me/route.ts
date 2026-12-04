import { authController } from "@/modules/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return authController.me();
}
