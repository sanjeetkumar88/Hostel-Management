import { NextRequest } from "next/server";
import { propertyController } from "@/modules/properties";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return propertyController.list(req);
}

export async function POST(req: NextRequest) {
  return propertyController.create(req);
}
