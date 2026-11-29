import assert from "node:assert/strict";
import { test } from "node:test";
import demo from "../data/demo/courses.demo.json" with { type: "json" };
import cases from "../eval/advisor-queries.json" with { type: "json" };
import { answerAdvisor } from "../lib/ai/advisor.ts";
import { advisorContext, advisorSteps } from "../lib/ai/advisor-context.ts";
import { advisorCredential, advisorSettings, reserveLive } from "../lib/ai/advisor-credentials.ts";
import { runAdvisorTool } from "../lib/ai/advisor-tools.ts";
import { advisorRequest, advisorResponse } from "../lib/ai/advisor-validation.ts";
import { compareCourses } from "../lib/courses/compare.ts";
import { validateCourses } from "../lib/courses/validate.ts";
import { createSearchIndex } from "../lib/search/bm25.ts";

const courses = validateCourses(demo);
const catalog = { courses, ...createSearchIndex(courses) };
const offline = (messages: string[], selectedIds?: string[]) => answerAdvisor({ messages, selectedIds }, catalog, "demo");

test("exercises all Persian advisor evaluation conversations with deterministic catalog grounding", async (t) => {
  const expected: Record<string, string[]> = {
    A001: ["python_beginner", "linear_algebra", "machine_learning"],
    A002: ["linear_algebra", "statistics", "machine_learning"],
    A003: ["web_foundations", "javascript", "react"],
    A004: ["deep_learning"], A005: ["linear_algebra", "statistics"],
    A006: ["machine_learning", "deep_learning"], A007: ["machine_learning"],
    A008: ["python_beginner", "linear_algebra"], A009: [], A010: [],
  };
  for (const item of cases) await t.test(item.id, async () => {
    const answer = await offline(item.messages);
    assert.ok(advisorResponse(answer));
    assert.equal(answer.source, "offline");
    assert.ok(expected[item.id].every((id) => answer.steps.some(({ topicId }) => topicId === id)));
    for (const step of answer.steps) {
      const url = new URL(step.href, "http://localhost");
      assert.equal(url.pathname, "/results");
      assert.equal(url.searchParams.get("topic"), step.topicId);
    }
    assert.ok(answer.courses.every((course) => courses.some((known) => known === course)));
    if (["A002", "A006"].includes(item.id)) {
      assert.ok(answer.skills.includes("python"));
      assert.ok(!answer.steps.some((step) => step.topicId === "python_beginner"));
    }
    if (item.id === "A004") assert.ok(answer.courses.every((course) => course.price_toman === 0));
    if (item.id === "A007") {
      assert.deepEqual(answer.budget, { scope: "total", max: 2000000 });
      assert.ok(answer.courses.length > 0);
      assert.ok(answer.courses.every((course) => (course.price_toman ?? Infinity) <= 2000000));
      assert.match(answer.message, /مجموع هزینهٔ/u);
    }
    if (item.id === "A009" || item.id === "A010") {
      assert.equal(answer.courses.length, 0);
      assert.equal(answer.steps.length, 0);
    }
  });
});

test("updates a per-course budget without losing the certificate or existing skills and accepts additional goals", async () => {
  const turns = ["پایتون بلدم، می‌خوام یادگیری ماشین یاد بگیرم", "برای هر دوره بودجه دو میلیون تومان با مدرک",
    "بودجه رو بکن ۵۰۰ هزار تومان", "دوره‌های مرتبط رو پیدا کن."];
  const answer = await offline(turns);
  assert.deepEqual(answer.budget, { scope: "course", max: 500000 });
  assert.ok(answer.skills.includes("python"));
  assert.equal(answer.courses.length, 0);
  assert.ok(answer.steps.every(({ href }) => href.includes("certificate=true") && href.includes("max_price=500000")));
  const accounting = await offline(["می‌خوام حسابداری یاد بگیرم"]);
  assert.equal(accounting.steps[0]?.topicId, "accounting");
  const unsupported = await offline(["می‌خوام سفالگری یاد بگیرم"]);
  assert.ok(unsupported.searchHref?.startsWith("/results?"));
});

test("compares only selected existing courses and rejects all unregistered or malformed tool requests", async () => {
  const ids = courses.slice(0, 3).map(({ id }) => id);
  assert.deepEqual(compareCourses(courses, ids), courses.slice(0, 3));
  for (const invalid of [[ids[0], ids[0]], [ids[0], "missing"], [...ids, courses[3].id]]) {
    assert.equal(compareCourses(courses, invalid), null);
  }
  const answer = await offline(["این دوره‌ها رو مقایسه کن."], ids);
  assert.deepEqual(answer.comparison?.titles, courses.slice(0, 3).map(({ title }) => title));
  const context = advisorContext(["دوره پایتون از فرادرس با مدرک"]);
  for (const tool of [
    { name: "unknown", args: {} },
    { name: "get_provider_courses", args: { providerId: "toplearn" } },
    { name: "search_courses", args: { price: 0 } },
    { name: "get_topic_details", args: { topicId: "accounting" } },
    { name: "compare_courses", args: { ids } },
  ]) assert.equal(runAdvisorTool(tool, context, catalog, []), null);
});

test("uses mocked Gemini tools and a validated roadmap and rejects generated course assertions", async () => {
  const messages = ["می‌خوام هوش مصنوعی رو از صفر شروع کنم."];
  const topics = advisorSteps(advisorContext(messages)).map(({ id }) => id);
  const selectTools = async () => [{ name: "search_courses", args: { topicId: "machine_learning" } }];
  const mock = (guidance: string) => ({ selectTools, generate: async () => JSON.stringify({ topics, guidance }) });
  const result = await answerAdvisor({ messages }, catalog, "demo", { model: mock("مبانی بردار و ماتریس را با تمرین مرور کنید.") });
  assert.equal(result.source, "gemini");
  assert.ok(advisorResponse(result));
  assert.ok(result.courses.some((course) => course.id === "demo-machine-learning"));
  for (const model of [
    mock("قیمت یک دورهٔ خیالی ۱۰۰ تومان است."),
    { ...mock(""), selectTools: async () => [{ name: "search_courses", args: { topicId: "fake" } }] },
    { ...mock(""), selectTools: async () => Array.from({ length: 4 }, () => ({ name: "search_courses", args: {} })) },
  ]) {
    const failure = await answerAdvisor({ messages }, catalog, "demo", { model });
    assert.equal(failure.source, "offline");
    assert.equal(failure.failure, "invalid_response");
  }
});

test("handles mocked invalid credentials, quota and timeouts and returns honest empty-catalog responses", async () => {
  const input = { messages: ["می‌خوام یادگیری ماشین یاد بگیرم."] };
  for (const [status, rpcStatus, expected] of [[401, "UNAUTHENTICATED", "invalid_credentials"], [429, "RESOURCE_EXHAUSTED", "quota_unknown"]] as const) {
    const model = { selectTools: async () => { throw { status, message: JSON.stringify({ error: { code: status, status: rpcStatus } }) }; },
      generate: async () => "" };
    assert.equal((await answerAdvisor(input, undefined, "production", { model })).failure, expected);
  }
  const slow = { selectTools: () => new Promise<never>(() => {}), generate: async () => "" };
  const response = await answerAdvisor(input, undefined, "production", { model: slow, timeout: 8 });
  assert.equal(response.failure, "timeout");
  assert.deepEqual(response.courses, []);
  assert.ok(response.steps.length);
  assert.equal(advisorRequest({ messages: ["ok"], apiKey: "no-key-field" }), false);
  assert.equal(advisorRequest({ messages: Array(17).fill("hello") }), false);
});

test("the six Persian acceptance prompts retain context and execute validated tool calls on a mocked online adapter", async () => {
  const messages = [
    "مهندسی کامپیوتر قبول شدم. قبل از شروع دانشگاه چی بخونم؟",
    "پایتون بلدم و می‌خوام هوش مصنوعی یاد بگیرم.",
    "دوره‌های مناسب پایتون رو از کاتالوگ پیدا کن.",
    "یه دوره جبر خطی می‌خوام که ماتریس، کوواریانس و همبستگی داشته باشه.",
    "بودجه‌ام دو میلیون تومنه.",
    "حالا فقط دوره‌های رایگان رو نشون بده.",
  ];
  for (let index = 0; index < messages.length; index += 1) {
    const turns = messages.slice(0, index + 1);
    const answer = await answerAdvisor({ messages: turns }, catalog, "demo", { model: {
      selectTools: async ({ context }) => {
        assert.doesNotMatch(context, /torob-learn-demo\.invalid|demo-python-basics/u);
        return [{ name: "search_courses", args: {} }];
      },
      generate: async ({ query }) => {
        const payload = JSON.parse(query);
        return JSON.stringify({ topics: payload.topics.map((topic: { id: string }) => topic.id), guidance: "از تمرین کوتاه و مرور پیش‌نیازها آغاز کنید." });
      },
    } });
    assert.ok(advisorResponse(answer));
    assert.equal(answer.source, "gemini");
    assert.ok(answer.toolCalls?.some(({ name, source }) => name === "search_courses" && source === "model"));
    assert.ok(answer.courses.every((course) => courses.includes(course)));
    if (index === 0) assert.equal(answer.steps.length, 0);
    if (index === 1) assert.ok(answer.skills.includes("python") && !answer.steps.some((step) => step.topicId === "python_beginner"));
    if (index === 3) assert.match(answer.message, /پوشش کامل/u);
    if (index >= 4) assert.equal(answer.budget?.max, 2000000);
    if (index === 5) assert.ok(answer.courses.every((course) => course.price_toman === 0));
  }
});

test("keeps server and personal credentials behind the private loopback runtime and HTTPS personal gate", () => {
  const flags = { NODE_ENV: "development", TOROB_PRIVATE_DEV: "true", TOROB_PRIVATE_LIVE: "true", AI_ENABLED: "true",
    AI_PROVIDER: "gemini", GEMINI_MODEL: "gemini-3.5-flash-lite", GEMINI_API_KEY: "fixture-server-key", AI_ALLOW_PERSONAL_KEY: "true" };
  const before = Object.fromEntries(Object.keys(flags).map((key) => [key, process.env[key]]));
  try {
    Object.assign(process.env, flags);
    const local = new Request("http://localhost/api/advisor");
    const secure = new Request("https://localhost/api/advisor", { headers: { "x-torob-gemini-key": "fixture-personal-key" } });
    const remote = new Request("https://public.example/api/advisor");
    assert.ok(advisorSettings(local).serverAvailable);
    assert.ok(!advisorSettings(local).personalAvailable);
    assert.ok(advisorSettings(secure).personalAvailable);
    assert.equal("key" in advisorSettings(secure), false);
    assert.deepEqual(advisorCredential(local, "personal"), { failure: "disabled" });
    assert.equal("key" in advisorCredential(secure, "personal"), true);
    assert.deepEqual(advisorCredential(remote, "server"), { failure: "disabled" });
    process.env.TOROB_PRIVATE_DEV = "false";
    assert.deepEqual(advisorCredential(local, "server"), { failure: "disabled" });
  } finally {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  const release = reserveLive(18);
  assert.ok(release);
  assert.equal(reserveLive(1), null);
  release();
});
