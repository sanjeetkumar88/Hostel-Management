import { NextRequest } from "next/server";
import { platformController } from "@/modules/platform";

export const dynamic = "force-dynamic";

export async function GET() {
  return platformController.list();
}

export async function POST(req: NextRequest) {
  return platformController.provision(req);
}
