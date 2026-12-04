import { NextRequest } from "next/server";
import { organizationController } from "@/modules/organizations";

export const dynamic = "force-dynamic";

export async function GET() {
  return organizationController.getCurrent();
}

export async function PATCH(req: NextRequest) {
  return organizationController.updateCurrent(req);
}
