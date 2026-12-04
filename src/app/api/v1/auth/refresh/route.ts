import { authController } from "@/modules/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  return authController.refresh();
}
