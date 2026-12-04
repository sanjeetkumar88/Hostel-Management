import { NextRequest } from "next/server";
import { staffController } from "@/modules/staff";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return staffController.invite(req);
}
