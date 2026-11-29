import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import courseSchema from "../../data/schema.json" with { type: "json" };
import { privateCatalogModes } from "../courses/mode.ts";
import { courseIdPattern } from "../courses/compare.ts";
import { connectionCategories, modelIdPattern } from "./connection-contract.ts";
import { providerById, topicById } from "../discovery/registry.ts";
import { advisorModes, advisorToolNames, maxAdvisorMessage, maxAdvisorTurns, type AdvisorAnswer, type AdvisorMode, type AdvisorToolName } from "./advisor-types.ts";

const ajv = new Ajv2020({ strict: true });
addFormats(ajv);
const string = (maxLength: number) => ({ type: "string", minLength: 1, maxLength: maxLength, pattern: "\\S" });
const object = (properties: object, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const array = (items: object, maxItems: number) => ({ type: "array", items, maxItems });
const modelTopic = { type: "string", enum: [...topicById.keys()] };
const provider = { type: "string", enum: [...providerById.keys()] };
const mode = { type: "string", enum: advisorModes };
const geminiModel = { type: "string", pattern: modelIdPattern.source, maxLength: 100 };
const ids = { ...array(string(120), 3), uniqueItems: true };
const concepts = { ...array(string(65), 8), uniqueItems: true };
const conceptLabels = array(string(65), 8);

export const advisorRequest = ajv.compile<{ messages: string[]; mode?: AdvisorMode; model?: string; providerId?: string; providerIds?: string[]; selectedIds?: string[]; courseId?: string }>(
  object({ messages: { ...array(string(maxAdvisorMessage), maxAdvisorTurns), minItems: 1 }, mode, model: geminiModel, providerId: provider,
    providerIds: { ...array(provider, 20), uniqueItems: true }, selectedIds: ids,
    courseId: { ...string(120), pattern: courseIdPattern.source } }, ["messages"]));
export const connectionRequest = ajv.compile<{ mode: "server" | "personal"; model?: string; action?: "test" | "models" }>(
  object({ mode: { type: "string", enum: ["server", "personal"] }, model: geminiModel, action: { enum: ["test", "models"] } }, ["mode"]));

export const toolsSchema = {
  search_courses: object({ topicId: modelTopic, concepts }, []),
  get_topic_details: object({ topicId: modelTopic }),
  get_provider_courses: object({ providerId: provider, topicId: modelTopic }, ["providerId"]),
  compare_courses: object({ ids: { ...ids, minItems: 2 } }),
};
const validators = Object.fromEntries(Object.entries(toolsSchema).map(([name, schema]) => [name, ajv.compile(schema)]));
export function validTool(name: string, args: unknown): args is Record<string, unknown> {
  return Object.hasOwn(validators, name) && validators[name](args);
}
export const roadmapOutputSchema = {
  type: "object", additionalProperties: false, required: ["topics", "guidance"],
  properties: { topics: { type: "array", items: { type: "string", enum: [...topicById.keys()] }, maxItems: 6 },
    guidance: { type: "string" } },
};
export const roadmapOutput = ajv.compile<{ topics: string[]; guidance: string }>(roadmapOutputSchema);

const searchHref = { type: "string", pattern: "^/results\\?", maxLength: 2400 };
export const advisorResponse = ajv.compile<AdvisorAnswer>(object({
  source: { enum: ["offline", "gemini"] },
  mode: { enum: ["production", ...privateCatalogModes] },
  failure: { enum: [...connectionCategories, "quota"] },
  onlineLatencyMs: { type: "integer", minimum: 0 },
  observedPrices: { type: "object", maxProperties: 6, additionalProperties: object({
    amountToman: { type: "integer", minimum: 0 }, checkedAt: { type: "string", format: "date-time" }, distinctOfferTiers: { type: "boolean" },
  }) },
  message: string(1000), skills: array(string(120), 40),
  guidance: string(350),
  budget: { anyOf: [{ type: "null" }, object({ scope: { enum: ["total", "course"] }, max: { type: "integer", minimum: 0 } })] },
  steps: array(object({ id: string(80), topicId: modelTopic, title: string(160), why: string(280), dependsOn: array(string(80), 6), href: searchHref }), 6),
  courses: array(courseSchema.items, 6),
  suggestions: array(string(160), 4),
  searchHref,
  courseContext: object({ href: { type: "string", pattern: "^/courses/[^/?#]+$", maxLength: 1800 }, title: string(1000) }),
  comparison: object({ href: { type: "string", pattern: "^/compare\\?" }, titles: array(string(1000), 3), recommendation: string(420) }, ["href", "titles"]),
  recommendations: array(object({ courseId: string(120), reason: string(220),
    covered: conceptLabels, related: conceptLabels, inferred: conceptLabels, missing: conceptLabels }), 6),
  toolCalls: array(object({ name: { type: "string", enum: advisorToolNames satisfies readonly AdvisorToolName[] },
    source: { enum: ["model", "rules"] } }), 7),
  providerIds: array(provider, 20),
}, ["source", "mode", "message", "skills", "budget", "steps", "courses", "suggestions"]));
