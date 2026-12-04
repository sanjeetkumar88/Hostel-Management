import { okResponse } from "@/shared/response/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  return okResponse({ status: "alive", timestamp: new Date().toISOString() }, "Service is alive");
}
