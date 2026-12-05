import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { getStorageAdapter } from "@/infrastructure/storage/cloudinary.adapter";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuth("residents:write");
    const { id: residentId } = await context.params;
    const publicId = `${ctx.organizationId}/residents/${residentId}/${crypto.randomUUID()}`;
    const signed = getStorageAdapter().createSignedUpload(publicId);
    return okResponse(signed, "Signed upload parameters generated");
  } catch (error) {
    return handleRouteError(error);
  }
}
