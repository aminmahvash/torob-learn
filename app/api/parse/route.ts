import { parseQuery } from "@/lib/ai/query-parser";
import { parseRequest, parseResponse } from "@/lib/ai/validation";
import { apiError, apiJson, jsonBody, requestLimit } from "@/lib/server/json-request";
import { advisorCredential, reserveLive } from "@/lib/ai/advisor-credentials";

export const runtime = "nodejs";
const limited = requestLimit(60);

export async function POST(request: Request) {
  const input = await jsonBody(request);
  if ("error" in input) return input.error;
  if (!parseRequest(input.body)) return apiError(400, "invalid_query");
  const limit = limited();
  if (limit) return limit;
  const credential = advisorCredential(request, "server");
  if ("key" in credential && input.body.query.includes(credential.key)) return apiError(400, "credentials_in_query");
  const release = "key" in credential ? reserveLive(1) : null;
  try {
    const result = await parseQuery(input.body.query.trim(), {
      signal: request.signal, environment: release ? process.env : {},
    });
    return parseResponse(result) ? apiJson(result) : apiError(500, "invalid_response");
  } finally {
    release?.();
  }
}
