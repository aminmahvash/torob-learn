
import { advisorCredential, advisorKey, advisorSettings, credentialTag, livePermit, rememberModels } from "./advisor-credentials.ts";
import { connectionRequest } from "./advisor-validation.ts";
import { connectionAdvice, isModelId, type ConnectionDiagnostic, type DiagnosticFailure } from "./connection-contract.ts";
import { classifyProviderException, classifyProviderReply, retryAfterSeconds } from "./provider-failure.ts";
import { apiJson, jsonBody, requestLimit } from "../server/json-request.ts";

const origin = "https://generativelanguage.googleapis.com/v1beta/";
const greeting = "سلام";
const modelPages = 2;

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

async function readProviderJson(response: Response): Promise<unknown> {
  const sizeLimit = 256 * 1024;
  const reader = response.body?.getReader();
  if (!reader || !response.headers.get("content-type")?.includes("application/json")) {
    if (reader) await reader.cancel();
    return null;
  }
  let size = 0;
  let raw = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > sizeLimit) return null;
      raw += decoder.decode(value, { stream: true });
    }
    try { return JSON.parse(raw + decoder.decode()); } catch { return null; }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

type Outcome =
  | { status: "connected"; actualModel: string }
  | { status: "models_ready"; models: string[]; modelsTruncated: boolean }
  | { status: "failed"; failure: DiagnosticFailure };

async function diagnose(fetcher: typeof fetch, key: string, model: string | null, signal: AbortSignal): Promise<Outcome> {
  async function call(path: string, body?: object) {
    const response = await fetcher(origin + path, {
      ...(body ? { method: "POST", body: JSON.stringify(body) } : { method: "GET" }),
      headers: { "x-goog-api-key": key, ...(body ? { "Content-Type": "application/json" } : {}) },
      signal, cache: "no-store", redirect: "manual",
    });
    const payload = await readProviderJson(response);
    return response.ok ? { payload } : {
      failure: classifyProviderReply(response.status, payload, response.headers.get("retry-after")),
    };
  }
  function invalid(): Outcome {
    return { status: "failed", failure: { source: "gemini", category: "invalid_response", httpStatus: 200 } };
  }
  if (model) {
    const result = await call("models/" + model + ":generateContent", {
      contents: [{ role: "user", parts: [{ text: "فقط کلمهٔ سلام را بنویس." }] }],
      generationConfig: {
        maxOutputTokens: 64, responseMimeType: "application/json",
        responseJsonSchema: { type: "object", properties: { answer: { type: "string", enum: [greeting] } },
          required: ["answer"], additionalProperties: false },
      },
    });
    if ("failure" in result && result.failure) return { status: "failed", failure: result.failure };
    const reply = object(result.payload);
    const candidate = Array.isArray(reply.candidates) ? object(reply.candidates[0]) : {};
    const parts = object(candidate.content).parts;
    const text = Array.isArray(parts) ? parts.map(object).filter((part) => part.thought !== true && typeof part.text === "string")
      .map((part) => part.text).join("") : "";
    try {
      const answer = object(JSON.parse(text));
      const actualModel = typeof reply.modelVersion === "string" ? reply.modelVersion.replace(/^models\//u, "") : null;
      if (candidate.finishReason === "STOP" && isModelId(actualModel) && answer.answer === greeting && Object.keys(answer).length === 1) {
        return { status: "connected", actualModel };
      }
    } catch { /* The provider can finish without a complete structured response. */ }
    return invalid();
  }

  const models = new Set<string>();
  let pageToken = "";
  for (let index = 0; index < modelPages; index += 1) {
    const query = new URLSearchParams({ pageSize: "100", ...(pageToken ? { pageToken } : {}) });
    const result = await call("models?" + query);
    if ("failure" in result && result.failure) return { status: "failed", failure: result.failure };
    const page = object(result.payload);
    if (!Array.isArray(page.models)) return invalid();
    for (const item of page.models) {
      const entry = object(item);
      const name = typeof entry.name === "string" ? entry.name.replace(/^models\//u, "") : null;
      if (isModelId(name) && Array.isArray(entry.supportedGenerationMethods) && entry.supportedGenerationMethods.includes("generateContent")) models.add(name);
    }
    pageToken = typeof page.nextPageToken === "string" ? page.nextPageToken.slice(0, 2048) : "";
    if (!pageToken) break;
  }
  return { status: "models_ready", models: [...models].sort(), modelsTruncated: Boolean(pageToken) };
}

function failureResponse(model: string | null, failure: DiagnosticFailure, upstreamLatencyMs: number | null = null) {
  const response: ConnectionDiagnostic = {
    provider: "Gemini", status: "failed", model, actualModel: null, source: failure.source,
    category: failure.category, httpStatus: failure.httpStatus, explanation: connectionAdvice[failure.category],
    retryAfterSeconds: failure.retryAfterSeconds ?? null, testedAt: new Date().toISOString(), upstreamLatencyMs,
  };
  const status = failure.httpStatus && failure.httpStatus >= 400 ? failure.httpStatus
    : failure.category === "timeout" ? 504 : failure.category === "aborted" ? 499 : 502;
  return apiJson(response, status, failure.retryAfterSeconds !== undefined ? { "Retry-After": String(failure.retryAfterSeconds) } : undefined);
}

export function createConnectionHandler({ fetcher = fetch, permit = livePermit, maxRequests = 8 } = {}) {
  const limit = requestLimit(maxRequests);
  const active = new Set<string>();
  const backoff = new Map<string, { until: number; failure: DiagnosticFailure }>();
  return async function POST(request: Request) {
    const settings = advisorSettings(request);
    const input = await jsonBody(request);
    if ("error" in input) return failureResponse(settings.model, { source: "application", category: "invalid_request", httpStatus: input.error.status });
    if (!connectionRequest(input.body)) return failureResponse(settings.model, { source: "application", category: "invalid_request", httpStatus: 400 });
    const listing = input.body.action === "models";
    const model = input.body.model ?? settings.model;
    const limited = limit();
    if (limited) return failureResponse(model, {
      source: "application", category: "internal_rate_limit", httpStatus: 429,
      retryAfterSeconds: retryAfterSeconds(limited.headers.get("retry-after")),
    });
    const credential = listing ? advisorKey(request, input.body.mode) : advisorCredential(request, input.body.mode, input.body.model);
    if ("failure" in credential) return failureResponse(model, {
      source: "application", category: credential.failure,
      httpStatus: credential.failure === "disabled" ? 403 : credential.failure === "missing_key" ? 401 : 422,
    });

    const tag = credentialTag(credential.key);
    const saved = backoff.get(tag);
    if (saved) {
      if (saved.until > Date.now()) return failureResponse(model, {
        ...saved.failure, retryAfterSeconds: Math.ceil((saved.until - Date.now()) / 1000),
      });
      backoff.delete(tag);
    }
    if (active.has(tag)) return failureResponse(model, { source: "application", category: "request_pending", httpStatus: 409 });
    const reservation = permit(listing ? modelPages : 1);
    if ("failure" in reservation) return failureResponse(model, {
      source: "application", category: reservation.failure, httpStatus: 429, retryAfterSeconds: reservation.retryAfterSeconds,
    });
    active.add(tag);
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(9500)]);
    const started = performance.now();
    try {
      const result = await diagnose(fetcher, credential.key, listing ? null : model, signal);
      const upstreamLatencyMs = Math.round(performance.now() - started);
      if (result.status === "failed") {
        const { failure } = result;
        if ((failure.httpStatus === 429 || failure.httpStatus === 503) && failure.retryAfterSeconds) {
          if (backoff.size >= 32) {
            const oldest = backoff.keys().next().value;
            if (oldest !== undefined) backoff.delete(oldest);
          }
          backoff.set(tag, { until: Date.now() + failure.retryAfterSeconds * 1000, failure });
        }
        return failureResponse(model, failure, upstreamLatencyMs);
      }
      if (result.status === "models_ready") rememberModels(credential.key, result.models);
      const diagnostic: ConnectionDiagnostic = {
        ...result, provider: "Gemini", model, actualModel: result.status === "connected" ? result.actualModel : null,
        source: "gemini", httpStatus: 200, category: null, retryAfterSeconds: null,
        explanation: result.status === "connected" ? "اتصال آنلاین برقرار است. پاسخ فارسی از Gemini دریافت شد."
          : "فهرست مدل‌های دارای تولید متن دریافت شد. سهمیه و قابلیت‌های هر مدل جداگانه بررسی می‌شوند.",
        testedAt: new Date().toISOString(), upstreamLatencyMs,
      };
      return apiJson(diagnostic);
    } catch (error) {
      return failureResponse(model, classifyProviderException(error, signal));
    } finally {
      active.delete(tag);
      reservation.release();
    }
  };
}
