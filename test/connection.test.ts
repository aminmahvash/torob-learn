
import assert from "node:assert/strict";
import { test } from "node:test";
import { advisorCredential, advisorSettings, geminiKeyState } from "../lib/ai/advisor-credentials.ts";
import { advisorRequest } from "../lib/ai/advisor-validation.ts";
import { createConnectionHandler } from "../lib/ai/connection-service.ts";
import { readConnectionDiagnostic } from "../lib/ai/connection-contract.ts";
import { classifyProviderException, classifyProviderReply, retryAfterSeconds } from "../lib/ai/provider-failure.ts";

const sampleKey = "local-fixture.version_abc";
const model = "gemini-3.5-flash-lite";
const alternative = "gemini-fixture-listed";
const permit = () => ({ release() {} });
const ok = (actualModel = model) => Response.json({
  candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"answer":"سلام"}' }] } }],
  modelVersion: actualModel,
});
const assumed = {
  NODE_ENV: "development", TOROB_PRIVATE_DEV: "true", TOROB_PRIVATE_LIVE: "true", AI_ENABLED: "true",
  AI_PROVIDER: "gemini", GEMINI_API_KEY: sampleKey, GEMINI_MODEL: model, AI_ALLOW_PERSONAL_KEY: "true",
};
const before = Object.fromEntries(Object.keys(assumed).map((key) => [key, process.env[key]]));
test.beforeEach(() => Object.assign(process.env, assumed));
test.afterEach(() => {
  for (const [key, value] of Object.entries(before)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});

function request(body: object = { mode: "server" }, base = "http://127.0.0.1:3105", headers: HeadersInit = {}) {
  return new Request(base + "/api/advisor/connection", {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
  });
}

const rpc = (code: number, status: string, details: object[] = [], message = "") => ({ error: { code, status, details, message } });
const info = (reason: string, metadata = {}) => ({ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason, metadata });
const violation = (metrics: object) => ({ "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [metrics] });

test("reads private configuration and accepts opaque dotted keys while rejecting missing, placeholder and unsafe headers", () => {
  assert.equal(geminiKeyState(sampleKey), "present");
  assert.equal(geminiKeyState(""), "missing");
  assert.equal(geminiKeyState("replace_this_api_key"), "invalid");
  assert.equal(geminiKeyState("fixture\r\nHeader"), "invalid");
  const settings = advisorSettings(request());
  assert.deepEqual(settings, { provider: "Gemini", model, liveAvailable: true, serverAvailable: true,
    serverKeyState: "present", personalAvailable: false });
  assert.doesNotMatch(JSON.stringify(settings), /local-fixture/u);
  assert.equal(advisorSettings(request({}, "https://public.example")).serverKeyState, "hidden");
  assert.deepEqual(advisorCredential(request(), "offline"), { failure: "disabled" });
  process.env.TOROB_PRIVATE_LIVE = "false";
  assert.equal(advisorSettings(request()).liveAvailable, false);
});

test("no upstream call occurs for missing credentials, unsupported private mode or invalid model selections", async () => {
  const handler = createConnectionHandler({ permit, fetcher: async () => { throw new Error("Unexpected call"); } });
  process.env.GEMINI_API_KEY = "";
  const missing = await handler(request());
  assert.equal(missing.status, 401);
  assert.equal((await missing.json()).category, "missing_key");
  process.env.GEMINI_API_KEY = "your_key_placeholder";
  assert.equal((await (await handler(request())).json()).category, "invalid_credentials");
  process.env.GEMINI_API_KEY = sampleKey;
  assert.equal((await (await handler(request({ mode: "server", model: "gemini-unknown-selection" }))).json()).category, "invalid_model");
  assert.equal((await (await handler(request({ mode: "server", model: "../invalid" }))).json()).category, "invalid_request");
  assert.equal((await (await handler(request({ mode: "personal" }))).json()).category, "disabled");
  Object.assign(process.env, { NODE_ENV: "production" });
  assert.equal((await (await handler(request())).json()).source, "application");
});

test("one explicit test requires an authenticated Persian generation with a real response-shaped version and latency", async () => {
  let count = 0;
  const handler = createConnectionHandler({ permit, fetcher: async (path, init) => {
    count += 1;
    assert.equal(String(path), "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent");
    assert.equal(new Headers(init?.headers).get("x-goog-api-key"), sampleKey);
    assert.equal(init?.redirect, "manual");
    assert.equal(init?.method, "POST");
    assert.match(String(init?.body), /فقط کلمهٔ سلام/u);
    return ok(model + "-001");
  } });
  const response = await handler(request());
  const result = readConnectionDiagnostic(await response.json());
  assert.ok(result);
  assert.equal(result.status, "connected");
  assert.equal(result.actualModel, model + "-001");
  assert.equal(result.source, "gemini");
  assert.equal(result.httpStatus, 200);
  assert.equal(typeof result.upstreamLatencyMs, "number");
  assert.ok(!JSON.stringify(result).includes(sampleKey));
  assert.equal(count, 1);
});

test("an upstream HTTP 200 with malformed, blocked or unversioned text cannot mark the connection successful", async () => {
  for (const body of [{ configured: true }, { candidates: [{ finishReason: "SAFETY" }], modelVersion: model },
    { candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"answer":"سلام"}' }] } }] }]) {
    const handler = createConnectionHandler({ permit, fetcher: async () => Response.json(body) });
    const response = await handler(request());
    const value = await response.json();
    assert.equal(response.status, 502);
    assert.equal(value.status, "failed");
    assert.equal(value.httpStatus, 200);
    assert.equal(value.category, "invalid_response");
  }
  assert.equal(readConnectionDiagnostic({ status: "connected", latencyMs: 10 }), null);
});

test("structured Gemini failures distinguish quota types, billing, permissions and unsupported environment", () => {
  const samples = [
    [429, rpc(429, "RESOURCE_EXHAUSTED", [violation({ quotaValue: "0" })]), "zero_quota"],
    [429, rpc(429, "RESOURCE_EXHAUSTED", [violation({ quotaId: "GenerateRequestsPerMinutePerProjectPerModel" })]), "rpm_limit"],
    [429, rpc(429, "RESOURCE_EXHAUSTED", [violation({ quotaId: "GenerateContentInputTokensPerMinutePerModel" })]), "tpm_limit"],
    [429, rpc(429, "RESOURCE_EXHAUSTED", [violation({ quotaId: "GenerateRequestsPerDayPerProjectPerModel" })]), "daily_quota"],
    [429, rpc(429, "RESOURCE_EXHAUSTED"), "quota_unknown"],
    [400, rpc(400, "FAILED_PRECONDITION", [info("BILLING_DISABLED")]), "billing_required"],
    [400, rpc(400, "INVALID_ARGUMENT", [info("API_KEY_INVALID")]), "invalid_credentials"],
    [400, rpc(400, "FAILED_PRECONDITION", [], "User location is not supported for the API use."), "region_restricted"],
    [400, rpc(400, "INVALID_ARGUMENT", [info("MODEL_NOT_SUPPORTED")]), "unsupported_model"],
    [400, rpc(400, "INVALID_ARGUMENT"), "invalid_request"],
    [403, rpc(403, "PERMISSION_DENIED", [info("API_KEY_SERVICE_BLOCKED")]), "permission_denied"],
    [404, rpc(404, "NOT_FOUND"), "model_not_found"],
    [503, rpc(503, "UNAVAILABLE"), "provider_error"],
  ] as const;
  for (const [status, body, expected] of samples) {
    const result = classifyProviderReply(status, body);
    assert.equal(result.source, "gemini");
    assert.equal(result.category, expected);
  }
  assert.equal(classifyProviderReply(429, null).source, "infrastructure");
  assert.equal(retryAfterSeconds("Fri, 01 Jan 2027 00:00:03 GMT", Date.UTC(2027, 0, 1)), 3);
  assert.equal(classifyProviderException(new TypeError("fetch failed"), new AbortController().signal).category, "network_error");
  assert.equal(classifyProviderException({}, AbortSignal.abort(new DOMException("deadline", "TimeoutError"))).category, "timeout");
});

test("throttle source is explicit and upstream retry hints prevent repeated requests without automatic retries", async () => {
  let hits = 0;
  const fetcher: typeof fetch = async () => {
    hits += 1;
    return Response.json(rpc(429, "RESOURCE_EXHAUSTED", [
      { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "3.1s" },
    ], "never expose the raw body " + sampleKey), { status: 429, headers: { "Retry-After": "6" } });
  };
  const handler = createConnectionHandler({ permit, fetcher });
  const response = await handler(request());
  const providerResult = await response.json();
  assert.equal(response.status, 429);
  assert.equal(providerResult.source, "gemini");
  assert.equal(providerResult.retryAfterSeconds, 6);
  assert.ok(!JSON.stringify(providerResult).includes(sampleKey));
  const backoff = await (await handler(request())).json();
  assert.equal(backoff.upstreamLatencyMs, null);
  assert.equal(hits, 1);
  const local = createConnectionHandler({ permit, maxRequests: 1, fetcher: async () => ok() });
  assert.equal((await local(request())).status, 200);
  const limited = await local(request());
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).source, "application");
});

test("concurrent probes are deduplicated and a nonretryable failure makes one upstream attempt", async () => {
  let begin!: () => void;
  const started = new Promise<void>((resolve) => { begin = resolve; });
  let finish!: (response: Response) => void;
  const held = new Promise<Response>((resolve) => { finish = resolve; });
  let hits = 0;
  const handler = createConnectionHandler({ permit, fetcher: async () => { hits += 1; begin(); return held; } });
  const first = handler(request());
  await started;
  const duplicate = await handler(request());
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).category, "request_pending");
  finish(Response.json(rpc(401, "UNAUTHENTICATED"), { status: 401 }));
  assert.equal((await first).status, 401);
  assert.equal(hits, 1);
});

test("only authenticated model discovery can authorize an override, and discovery never marks a model connected", async () => {
  let hits = 0;
  const handler = createConnectionHandler({ permit, fetcher: async (url, init) => {
    hits += 1;
    if (init?.method === "GET") {
      assert.match(String(url), /\/models\?/u);
      return Response.json({ models: [
        { name: "models/" + model, supportedGenerationMethods: ["generateContent"] },
        { name: "models/" + alternative, supportedGenerationMethods: ["generateContent"] },
        { name: "models/gemini-image-only-fixture", supportedGenerationMethods: ["predict"] },
      ] });
    }
    assert.match(String(url), new RegExp(alternative + ":generateContent$", "u"));
    return ok(alternative);
  } });
  const list = await (await handler(request({ mode: "server", action: "models" }))).json();
  assert.equal(list.status, "models_ready");
  assert.deepEqual(list.models, [model, alternative]);
  assert.equal(list.actualModel, null);
  assert.ok(advisorRequest({ messages: ["دورهٔ پایتون"], mode: "server", model: alternative }));
  assert.deepEqual(advisorCredential(request(), "server", alternative), { key: sampleKey, model: alternative });
  const tested = await (await handler(request({ mode: "server", model: alternative }))).json();
  assert.equal(tested.status, "connected");
  assert.equal(tested.model, alternative);
  assert.equal(hits, 2);
  assert.deepEqual(advisorCredential(request(), "server"), { key: sampleKey, model });
  process.env.GEMINI_API_KEY = "different-fixture.authorization";
  assert.deepEqual(advisorCredential(request(), "server", alternative), { failure: "invalid_model" });
});
