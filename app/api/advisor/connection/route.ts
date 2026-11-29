
import { advisorSettings } from "@/lib/ai/advisor-credentials";
import { createConnectionHandler } from "@/lib/ai/connection-service";
import { apiJson } from "@/lib/server/json-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  return apiJson(advisorSettings(request));
}
export const POST = createConnectionHandler();
