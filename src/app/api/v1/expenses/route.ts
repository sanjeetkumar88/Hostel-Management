import { NextRequest } from "next/server";
import { expenseController } from "@/modules/expenses";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return expenseController.list(req);
}

export async function POST(req: NextRequest) {
  return expenseController.create(req);
}
