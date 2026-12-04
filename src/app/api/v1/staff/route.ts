import { NextRequest } from "next/server";
import { staffController } from "@/modules/staff";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return staffController.list(req);
}
