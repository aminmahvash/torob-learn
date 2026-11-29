import { env } from "node:process";
import { matchingTopicIds } from "../discovery/registry.ts";
import { normalizePersian, tokenize } from "../search/normalize.ts";
import type { StructuredProvider } from "./provider.ts";
import { parseInstruction } from "./prompts.ts";
import { parseWithRules } from "./providers/fallback.ts";
import { modelOutput, modelSchema, normalizedFilters } from "./validation.ts";
import { maxQueryLength, type FallbackReason, type Interpretation, type ParseResult } from "./types.ts";
import { geminiKeyState } from "./advisor-credentials.ts";

const requestTimeout = 4500;
const liveRequests: number[] = [];
let inFlight = 0;

function getPermit() {
  const now = Date.now();
  while (liveRequests.length && liveRequests[0] <= now - 60_000) liveRequests.shift();
  if (inFlight >= 3 || liveRequests.length >= 18) return false;
  liveRequests.push(now);
  inFlight += 1;
  return true;
}

export function interpretLocally(query: string, reason?: FallbackReason): ParseResult {
  const interpretation = parseWithRules(query);
  const hasStructure = interpretation.goalTopics.length || interpretation.topicIds.length || interpretation.existingSkills.length ||
    interpretation.issues.length || Object.keys(interpretation.filters).length;
  return { source: hasStructure ? "rules" : "keyword", ...(reason ? { reason } : {}), interpretation };
}

function groundedModel(query: string, baseline: Interpretation, raw: string): Interpretation | null {
  if (Buffer.byteLength(raw, "utf8") > 4096) return null;
  let result: unknown;
  try { result = JSON.parse(raw); } catch { return null; }
  if (!modelOutput(result)) return null;
  const requested = normalizedFilters(result.filters);
  if (!requested || Object.entries(requested).some(([key, value]) => baseline.filters[key as keyof typeof baseline.filters] !== value)) return null;
  const goal = normalizePersian(result.goal);
  const words = new Set(tokenize(goal));
  if (goal && (
    goal.length > maxQueryLength ||
    !(" " + normalizePersian(query.replace(/[،,.!؟؛;?]/gu, " ")) + " ").includes(" " + goal + " ") ||
    baseline.existingSkills.some((skill) => words.has(skill) && !baseline.goalTopics.includes(skill)) ||
    baseline.goalTopics.some((topic) => !words.has(topic))
  )) return null;
  const allowedTopics = new Set([...baseline.topicIds, ...matchingTopicIds(goal)]);
  if (result.topicIds.some((id) => !allowedTopics.has(id))) return null;
  if (!goal && !baseline.issues.length && !result.clarify) return null;
  // The local parser owns explicit filters. A model can refine the literal goal or ask for clarification.
  return {
    ...baseline,
    keywords: baseline.issues.length || !goal ? baseline.keywords : goal,
    topicIds: [...new Set([...baseline.topicIds, ...result.topicIds])],
    issues: result.clarify && !baseline.issues.includes("goal_ambiguous")
      ? [...baseline.issues, "goal_ambiguous"] : baseline.issues,
  };
}

type ParserEnvironment = Readonly<Record<string, string | undefined>>;
type ParserOptions = { provider?: StructuredProvider; signal?: AbortSignal; timeout?: number; environment?: ParserEnvironment };

export async function parseQuery(query: string, options: ParserOptions = {}): Promise<ParseResult> {
  const fallback = interpretLocally(query);
  const local = (reason: FallbackReason): ParseResult => ({ ...fallback, reason });
  const config: ParserEnvironment = options.environment ?? env;
  const model = config.GEMINI_MODEL?.trim();
  const key = config.GEMINI_API_KEY?.trim();
  if (!options.provider) {
    if (config.AI_ENABLED !== "true") return local("disabled");
    if (config.AI_PROVIDER !== "gemini" || !model || !/^gemini-[a-z0-9]+(?:[.-][a-z0-9]+)*$/u.test(model)) {
      return local("configuration");
    }
    if (!key) return local("missing_key");
    if (geminiKeyState(key) !== "present") return local("configuration");
    if (!getPermit()) return local("rate_limit");
  }
  const abort = new AbortController();
  const signal = options.signal ? AbortSignal.any([abort.signal, options.signal]) : abort.signal;
  const timer = setTimeout(() => abort.abort(), options.timeout ?? requestTimeout);
  let onAbort: (() => void) | undefined;
  try {
    const provider = options.provider ?? (await import("./providers/gemini.ts")).geminiProvider(key!, model!);
    if (signal.aborted) return local("timeout");
    const deadline = new Promise<never>((_, reject) => {
      onAbort = () => reject(new Error("Provider request aborted"));
      signal.addEventListener("abort", onAbort, { once: true });
    });
    const raw = await Promise.race([
      provider.generate({ system: parseInstruction, query, schema: modelSchema, signal }),
      deadline,
    ]);
    const interpretation = groundedModel(query, fallback.interpretation, raw);
    return interpretation ? { source: "gemini", interpretation } : local("invalid_response");
  } catch (error) {
    if (signal.aborted) return local("timeout");
    const status = typeof error === "object" && error !== null && "status" in error ? Number(error.status) : 0;
    return local(status === 429 ? "rate_limit" : [400, 401, 403, 404].includes(status) ? "configuration" : "provider_error");
  } finally {
    clearTimeout(timer);
    if (onAbort) signal.removeEventListener("abort", onAbort);
    if (!options.provider) inFlight -= 1;
  }
}
