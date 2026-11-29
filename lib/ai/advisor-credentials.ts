
import { createHash } from "node:crypto";
import { env } from "node:process";
import { privateRequest, securePrivateRequest } from "../server/private-runtime.ts";
import { isModelId, type ConnectionCategory } from "./connection-contract.ts";
import { classifyProviderException } from "./provider-failure.ts";
import type { AdvisorFailure, AdvisorMode, AdvisorSettings } from "./advisor-types.ts";

const calls: number[] = [];
let totalCalls = 0;
let inFlight = 0;

type LivePermit = { release: () => void } | { failure: "internal_rate_limit" | "internal_session_limit"; retryAfterSeconds?: number };

export function livePermit(callsNeeded: number): LivePermit {
  const now = Date.now();
  while (calls.length && calls[0] <= now - 60_000) calls.shift();
  if (totalCalls + callsNeeded > 120) return { failure: "internal_session_limit" } as const;
  if (inFlight >= 2) return { failure: "internal_rate_limit", retryAfterSeconds: 2 } as const;
  if (calls.length + callsNeeded > 18) return {
    failure: "internal_rate_limit", retryAfterSeconds: Math.max(1, Math.ceil((calls[calls.length + callsNeeded - 19] + 60_000 - now) / 1000)),
  } as const;
  totalCalls += callsNeeded;
  for (let count = 0; count < callsNeeded; count += 1) calls.push(now);
  inFlight += 1;
  return { release: () => { inFlight -= 1; } };
}

export function reserveLive(callsNeeded: number) {
  const permit = livePermit(callsNeeded);
  return "release" in permit ? permit.release : null;
}

export function geminiKeyState(raw?: string | null): AdvisorSettings["serverKeyState"] {
  const key = raw?.trim() ?? "";
  if (!key) return "missing";
  // An opaque header-safe value can include separators used by authorization keys.
  // The provider, rather than a legacy prefix check, verifies the credential.
  return key.length <= 180 && /^[A-Za-z0-9_.~-]{12,180}={0,2}$/u.test(key) &&
    !/^(?:your[_ -]|replace[_ -]|insert[_ -]|paste[_ -]|example[_ -]|placeholder|change[_ -])/iu.test(key)
    ? "present" : "invalid";
}

const modelsState = globalThis as typeof globalThis & {
  torobAdvisorModels?: Map<string, { expires: number; ids: Set<string> }>;
};
const modelLists = modelsState.torobAdvisorModels ??= new Map();

export function credentialTag(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

export function rememberModels(key: string, models: string[]) {
  const tag = credentialTag(key);
  modelLists.delete(tag);
  if (modelLists.size >= 16) {
    const oldest = modelLists.keys().next().value;
    if (oldest !== undefined) modelLists.delete(oldest);
  }
  modelLists.set(tag, { expires: Date.now() + 10 * 60_000, ids: new Set(models) });
}

export function advisorSettings(request: Request): AdvisorSettings {
  const model = env.GEMINI_MODEL?.trim() ?? "";
  const liveAvailable = privateRequest(request);
  const serverKeyState = liveAvailable ? geminiKeyState(env.GEMINI_API_KEY) : "hidden";
  return {
    provider: "Gemini", model: isModelId(model) ? model : null,
    liveAvailable, serverKeyState, serverAvailable: liveAvailable && serverKeyState === "present",
    personalAvailable: securePrivateRequest(request) && env.AI_ALLOW_PERSONAL_KEY === "true",
  };
}

export function advisorKey(request: Request, mode: AdvisorMode): { key: string; configuredModel: string | null } | { failure: ConnectionCategory } {
  const settings = advisorSettings(request);
  if (mode === "offline" || !settings.liveAvailable || (mode === "personal" && !settings.personalAvailable)) return { failure: "disabled" };
  const key = (mode === "personal" ? request.headers.get("x-torob-gemini-key") : env.GEMINI_API_KEY)?.trim() ?? "";
  const state = geminiKeyState(key);
  if (state !== "present") return { failure: state === "missing" ? "missing_key" : "invalid_credentials" };
  return { key, configuredModel: settings.model };
}

export function advisorCredential(request: Request, mode: AdvisorMode, requestedModel?: string):
  { key: string; model: string } | { failure: ConnectionCategory } {
  const credential = advisorKey(request, mode);
  if ("failure" in credential) return credential;
  const model = requestedModel ?? credential.configuredModel;
  if (!isModelId(model)) return { failure: "invalid_model" };
  if (model !== credential.configuredModel) {
    const list = modelLists.get(credentialTag(credential.key));
    if (!list || list.expires < Date.now() || !list.ids.has(model)) return { failure: "invalid_model" };
  }
  return { key: credential.key, model };
}

export function advisorFailure(error: unknown, signal: AbortSignal): AdvisorFailure {
  return classifyProviderException(error, signal).category;
}
