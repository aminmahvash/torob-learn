import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import courseSchema from "../../data/schema.json" with { type: "json" };
import { filterDefinitions, parseBrowseState, sortLabels, type BrowseState, type CatalogScope } from "../discovery/browse.ts";
import { categoryById, providerById, topicById } from "../discovery/registry.ts";
import type { Course } from "../courses/validate.ts";
import { privateCatalogModes, type CatalogMode } from "../courses/mode.ts";
import { fallbackReasons, issueCodes, maxQueryLength, type ParseResult } from "./types.ts";

const ajv = new Ajv2020({ strict: true });
addFormats(ajv);
const nonnegative = { type: "integer", minimum: 0, maximum: Number.MAX_SAFE_INTEGER };
const short = { type: "string", minLength: 1, maxLength: 240 };
const query = { type: "string", maxLength: maxQueryLength };
const stringArray = { type: "array", maxItems: 40, uniqueItems: true, items: short };
const topicArray = { type: "array", maxItems: topicById.size, uniqueItems: true, items: { enum: [...topicById.keys()] } };
const sort = { enum: Object.keys(sortLabels) };
const category = { enum: [...categoryById.keys()] };
const modelFields = Object.fromEntries(Object.entries(filterDefinitions).map(([key, spec]) => [
  key, "options" in spec ? { type: "string", enum: Object.keys(spec.options) } : { type: "string" },
]));
const filterShape = {
  type: "object", additionalProperties: false, properties: Object.fromEntries(
    Object.entries(filterDefinitions).map(([key, spec]) => [
      key, "kind" in spec && spec.kind === "number" ? { anyOf: [short, nonnegative] } : short,
    ]),
  ),
};
const filterResponseShape = {
  type: "object", additionalProperties: false,
  properties: Object.fromEntries(Object.keys(filterDefinitions).map((key) => [key, short])),
};
const scopeSchema = {
  oneOf: [
    { type: "object", additionalProperties: false, required: ["kind"], properties: { kind: { const: "all" } } },
    ...[
      ["category", [...categoryById.keys()]], ["provider", [...providerById.keys()]], ["topic", [...topicById.keys()]],
    ].map(([kind, ids]) => ({
      type: "object", additionalProperties: false, required: ["kind", "id"], properties: { kind: { const: kind }, id: { enum: ids } },
    })),
  ],
};

export const parseRequest = ajv.compile<{ query: string }>({
  type: "object", additionalProperties: false, required: ["query"],
  properties: { query: { ...query, pattern: "\\S" } },
});

type SearchRequest = {
  query?: string;
  keywords?: string;
  filters?: Record<string, string | number>;
  scope?: CatalogScope;
  category?: string;
  topic?: string;
  sort?: BrowseState["sort"];
  limit?: number;
  offset?: number;
};
export const searchRequest = ajv.compile<SearchRequest>({
  type: "object", additionalProperties: false, properties: {
    query, keywords: { ...query, pattern: "\\S" }, filters: filterShape, scope: scopeSchema, category, sort, topic: { enum: [...topicById.keys()] },
    limit: { type: "integer", minimum: 1, maximum: 25 },
    offset: { type: "integer", minimum: 0, maximum: 10000 },
  },
});

export type SearchResponse = {
  catalog: "empty" | "ready";
  mode?: Exclude<CatalogMode, "production">;
  total: number;
  offset: number;
  limit: number;
  courses: Course[];
};
export const searchResponse = ajv.compile<SearchResponse>({
  type: "object", additionalProperties: false, required: ["catalog", "total", "offset", "limit", "courses"],
  properties: {
    catalog: { enum: ["empty", "ready"] }, mode: { enum: privateCatalogModes }, total: nonnegative, offset: nonnegative, limit: nonnegative,
    courses: { type: "array", maxItems: 25, items: courseSchema.items },
  },
});

export const parseResponse = ajv.compile<ParseResult>({
  type: "object", additionalProperties: false, required: ["source", "interpretation"],
  properties: {
    source: { enum: ["gemini", "rules", "keyword"] }, reason: { enum: fallbackReasons },
    interpretation: {
      type: "object", additionalProperties: false, required: ["keywords", "goalTopics", "existingSkills", "topicIds", "filters", "issues"],
      properties: {
        keywords: query, goalTopics: stringArray, existingSkills: stringArray, topicIds: topicArray,
        filters: filterResponseShape, issues: { type: "array", uniqueItems: true, items: { enum: issueCodes } },
      },
    },
  },
});

export const modelSchema = {
  type: "object", additionalProperties: false, required: ["goal", "topicIds", "filters", "clarify"],
  properties: {
    goal: { type: "string" },
    topicIds: { type: "array", maxItems: topicById.size, items: { type: "string", enum: [...topicById.keys()] } },
    filters: { type: "object", additionalProperties: false, properties: modelFields },
    clarify: { type: "boolean" },
  },
};
export const modelOutput = ajv.compile<{
  goal: string; topicIds: string[]; filters: Record<string, string>; clarify: boolean;
}>(modelSchema);

export function normalizedFilters(filters: Record<string, string | number> = {}): BrowseState["filters"] | null {
  const entries = Object.entries(filters).map(([key, value]) => [key, String(value).trim()] as const);
  const normalized = parseBrowseState(Object.fromEntries(entries)).filters;
  if (Object.keys(normalized).length !== entries.length) return null;
  for (const key of ["provider", "exclude_provider"] as const) {
    const value = normalized[key];
    if (value === undefined) continue;
    const ids = [...new Set(value.split(",").map((id) => id.trim()))];
    if (ids.some((id) => !providerById.has(id))) return null;
    normalized[key] = ids.sort().join(",");
  }
  for (const language of [normalized.language, normalized.exclude_language]) {
    if (language !== undefined && !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/u.test(language)) return null;
  }
  return normalized;
}
