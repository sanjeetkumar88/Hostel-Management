import { NextRequest } from "next/server";
import { residentController } from "@/modules/residents";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return residentController.list(req);
}

export async function POST(req: NextRequest) {
  return residentController.create(req);
}
