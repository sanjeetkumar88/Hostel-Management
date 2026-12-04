import { NextRequest } from "next/server";
import { roomController } from "@/modules/rooms";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return roomController.listRoomTypes(req, id);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return roomController.createRoomType(req, id);
}
