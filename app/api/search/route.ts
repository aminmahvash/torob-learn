import { normalizedFilters, searchRequest, searchResponse } from "@/lib/ai/validation";
import { getCourseCatalog } from "@/lib/courses/catalog";
import { retrieveCourses } from "@/lib/search/retrieve";
import { apiError, apiJson, jsonBody, requestLimit } from "@/lib/server/json-request";

export const runtime = "nodejs";
const limited = requestLimit(180);

export async function POST(request: Request) {
  const input = await jsonBody(request);
  if ("error" in input) return input.error;
  if (!searchRequest(input.body)) return apiError(400, "invalid_search");
  const { query = "", keywords, category, topic, sort = "relevance", scope = { kind: "all" }, offset = 0, limit: size = 12 } = input.body;
  const filters = normalizedFilters(input.body.filters);
  if (!filters) return apiError(400, "invalid_filter");
  const limit = limited();
  if (limit) return limit;
  const snapshot = getCourseCatalog();
  if (!snapshot.ok) return apiError(503, "catalog_unavailable");
  const state = { query: query.trim(), keywords: keywords?.trim(), category, topic, sort, filters };
  const { results } = retrieveCourses(snapshot.catalog, state, scope);
  const response = {
    catalog: snapshot.catalog.size ? "ready" : "empty",
    ...(snapshot.catalog.mode !== "production" ? { mode: snapshot.catalog.mode } : {}),
    total: results.length, offset, limit: size, courses: results.slice(offset, offset + size),
  };
  return searchResponse(response) ? apiJson(response) : apiError(500, "invalid_response");
}
