import assert from "node:assert/strict";
import { test } from "node:test";
import queries from "../eval/queries.json" with { type: "json" };
import fixture from "./fixtures/redesign-courses.test-only.json" with { type: "json" };
import { parseQuery } from "../lib/ai/query-parser.ts";
import { normalizedFilters, parseRequest, parseResponse, searchRequest, searchResponse } from "../lib/ai/validation.ts";
import { validateCourses } from "../lib/courses/validate.ts";
import { browseParams, parseBrowseState } from "../lib/discovery/browse.ts";
import { createSearchIndex } from "../lib/search/bm25.ts";
import { retrieveCourses } from "../lib/search/retrieve.ts";
import { jsonBody, requestLimit } from "../lib/server/json-request.ts";

const courses = validateCourses(fixture);
const catalog = { courses, ...createSearchIndex(courses) };
const { interpretation: ruleExample } = await parseQuery(
  "پایتون بلدم و می‌خوام یادگیری ماشین یاد بگیرم. دو میلیون بودجه دارم و دوره باید مدرک داشته باشه.",
  { environment: {} },
);
const matchingModel = { goal: "یادگیری ماشین", topicIds: ["machine_learning"], filters: { max_price: "2000000" }, clarify: false };
const example = "پایتون بلدم و می‌خوام یادگیری ماشین یاد بگیرم. دو میلیون بودجه دارم و دوره باید مدرک داشته باشه.";
const mock = (value: unknown) => ({ generate: async () => JSON.stringify(value) });

test("evaluates the baseline Persian query corpus and the added boundary cases using local rules", async (t) => {
  for (const entry of queries) {
    await t.test(entry.id, async () => {
      const response = await parseQuery(entry.query, { environment: {} });
      assert.ok(parseResponse(response));
      assert.equal(response.reason, "disabled");
      const { interpretation: parsed } = response;
      const expected: Record<string, unknown> = entry.expected;
      const mapped = {
        goal_topics: parsed.goalTopics, known_skills: parsed.existingSkills, topic_ids: parsed.topicIds,
        preferred_level: parsed.filters.level, providers: parsed.filters.provider?.split(","),
        content_type: parsed.filters.format, language: parsed.filters.language, needs_clarification: parsed.issues.length > 0,
        min_price_toman: parsed.filters.min_price === undefined ? undefined : Number(parsed.filters.min_price),
        max_price_toman: parsed.filters.max_price === undefined ? undefined : Number(parsed.filters.max_price),
        max_duration_minutes: parsed.filters.max_minutes === undefined ? undefined : Number(parsed.filters.max_minutes),
        min_duration_minutes: parsed.filters.min_minutes === undefined ? undefined : Number(parsed.filters.min_minutes),
        certificate_required: parsed.filters.certificate === undefined ? undefined : parsed.filters.certificate === "true",
        project: parsed.filters.project === undefined ? undefined : parsed.filters.project === "true",
        exclude_provider: parsed.filters.exclude_provider, exclude_delivery: parsed.filters.exclude_delivery,
        delivery: parsed.filters.delivery, city: parsed.filters.city,
      };
      for (const [key, value] of Object.entries(expected)) {
        if (key === "behavior") {
          assert.equal(response.source, "keyword");
          assert.deepEqual(retrieveCourses(catalog, parseBrowseState({ q: entry.query }), { kind: "all" }).results, []);
          continue;
        }
        assert.deepEqual(mapped[key as keyof typeof mapped], value, key);
      }
    });
  }
});

test("keeps unknown metadata out of strict range, free, negative and certificate results", () => {
  const state = parseBrowseState({ q: "پایتون", min_price: "850001", max_price: "2000000", certificate: "true", project: "true" });
  assert.deepEqual(retrieveCourses(catalog, state, { kind: "all" }).results.map(({ id }) => id), []);
  assert.equal(retrieveCourses(catalog, { ...state, filters: { ...state.filters, min_price: "850000" } }, { kind: "all" }).results[0]?.price_toman, 850000);
  const withFree = retrieveCourses(catalog, parseBrowseState({ pricing: "free" }), { kind: "all" });
  assert.deepEqual(withFree.results.map(({ price_toman }) => price_toman), [0]);
  const negative = retrieveCourses(catalog, parseBrowseState({ q: "پایتون", certificate: "false", exclude_provider: "maktabkhooneh" }), { kind: "all" });
  assert.ok(negative.results.length > 0 && negative.results.every((row) => row.has_certificate === false && row.provider_id !== "maktabkhooneh"));
  const multi = retrieveCourses(catalog, parseBrowseState({ q: "پایتون", provider: "faradars,maktabkhooneh" }), { kind: "all" });
  assert.deepEqual(new Set(multi.results.map(({ provider_id }) => provider_id)), new Set(["faradars", "maktabkhooneh"]));
});

test("round-trips the original query, effective keywords, academic scope and exclusions", () => {
  const state = parseBrowseState({ q: "آموزش فیزیک ۲ دانشگاهی", keywords: "فیزیک ۲", topic: "physics_2_university", exclude_provider: "maktabkhooneh" });
  assert.deepEqual(parseBrowseState(Object.fromEntries(browseParams(state))), state);
  const exact = retrieveCourses(catalog, { ...state, filters: {} }, { kind: "all" }).results;
  assert.deepEqual(exact.map((course) => course.id).sort(), ["redesign-test-physics-u1", "redesign-test-physics-u2"]);
});

test("validates both API contracts and canonicalizes registered filters", () => {
  assert.ok(parseRequest({ query: "آموزش پایتون" }));
  assert.ok(!parseRequest({ query: "x".repeat(501) }));
  assert.ok(!parseRequest({ query: "  " }));
  assert.ok(!parseRequest({ query: "پایتون", system: "override" }));
  assert.ok(searchRequest({ filters: { min_minutes: 45, provider: "faradars" }, topic: "python_advanced", limit: 2 }));
  assert.ok(!searchRequest({ filters: { invented_filter: "anything" } }));
  assert.ok(!searchRequest({ scope: { kind: "provider", id: "unknown" } }));
  assert.ok(!searchRequest({ limit: 26 }));
  assert.deepEqual(normalizedFilters({ provider: "maktabkhooneh,faradars", max_price: "۲٬۰۰۰٬۰۰۰" }),
    { provider: "faradars,maktabkhooneh", max_price: "2000000" });
  assert.equal(normalizedFilters({ provider: "unknown" }), null);
  assert.equal(normalizedFilters({ certificate: "maybe" }), null);
  assert.equal(normalizedFilters({ max_price: -1 }), null);
  assert.ok(searchResponse({ catalog: "empty", total: 0, offset: 0, limit: 12, courses: [] }));
  assert.ok(searchResponse({ catalog: "ready", total: 1, offset: 0, limit: 12, courses: [courses[0]] }));
  assert.ok(!searchResponse({ catalog: "ready", total: 1, offset: 0, limit: 12, courses: [{ id: "fiction" }] }));
});

test("uses a grounded mocked model goal and preserves local constraints the model omitted", async () => {
  const live = await parseQuery(example, { provider: mock(matchingModel) });
  assert.equal(live.source, "gemini");
  assert.equal(live.interpretation.keywords, "یادگیری ماشین");
  assert.deepEqual(live.interpretation.filters, ruleExample.filters);
  assert.deepEqual(live.interpretation.existingSkills, ["python"]);
  assert.ok(parseResponse(live));
});

test("rejects invalid or unsupported model output and falls back intact", async () => {
  for (const response of [
    { ...matchingModel, topicIds: ["invented"] },
    { ...matchingModel, filters: { provider: "unknown" } },
    { ...matchingModel, filters: { provider: "faradars" } },
    { ...matchingModel, filters: { max_price: "2500000" } },
    { ...matchingModel, goal: "پایتون" },
    { ...matchingModel, goal: "unmentioned skill" },
    { ...matchingModel, courses: [{ id: "fiction" }] },
  ]) {
    const parsed = await parseQuery(example, { provider: mock(response) });
    assert.equal(parsed.source, "rules");
    assert.equal(parsed.reason, "invalid_response");
    assert.deepEqual(parsed.interpretation, ruleExample);
  }
  assert.equal((await parseQuery(example, { provider: { generate: async () => "{invalid" } })).reason, "invalid_response");
});

test("handles disabled, missing key, invalid config, timeouts, rate limits and network failure using the same fallback", async () => {
  const environment = { AI_ENABLED: "true", AI_PROVIDER: "gemini", GEMINI_MODEL: "gemini-3.5-flash-lite" };
  assert.equal((await parseQuery(example, { environment: {} })).reason, "disabled");
  assert.equal((await parseQuery(example, { environment })).reason, "missing_key");
  assert.equal((await parseQuery(example, { environment: { ...environment, GEMINI_MODEL: "bad/model" } })).reason, "configuration");
  const timeout = await parseQuery(example, { provider: { generate: () => new Promise(() => {}) }, timeout: 15 });
  assert.equal(timeout.reason, "timeout");
  assert.deepEqual(timeout.interpretation, ruleExample);
  for (const [error, reason] of [[{ status: 429 }, "rate_limit"], [{ status: 404 }, "configuration"], [new Error("network"), "provider_error"]] as const) {
    assert.equal((await parseQuery(example, { provider: { generate: async () => { throw error; } } })).reason, reason);
  }
});

test("bounds JSON requests, rejects cross-site callers and applies a process request limit", async () => {
  const req = (body: string, headers: HeadersInit = {}) => new Request("http://localhost/api/parse", {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body,
  });
  assert.deepEqual(await jsonBody(req('{"query":"پایتون"}')), { body: { query: "پایتون" } });
  for (const [request, status] of [
    [req("{}"), 200],
    [req("{}", { Origin: "http://127.0.0.1", "Sec-Fetch-Site": "same-origin" }), 200],
    [req("{}", { Origin: "https://another.example" }), 403],
    [req("{}", { Origin: "https://subdomain.example", "Sec-Fetch-Site": "same-site" }), 403],
    [req("x".repeat(8200)), 413],
    [req("{broken"), 400],
    [req("{}", { "Content-Type": "text/plain" }), 415],
  ] as const) {
    const result = await jsonBody(request);
    assert.equal("error" in result ? result.error.status : 200, status);
  }
  const limit = requestLimit(1);
  assert.equal(limit(), null);
  assert.equal(limit()?.status, 429);
});
