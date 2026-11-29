
import assert from "node:assert/strict";
import { test } from "node:test";
import demo from "../data/demo/courses.demo.json" with { type: "json" };
import { answerAdvisor } from "../lib/ai/advisor.ts";
import { advisorContext } from "../lib/ai/advisor-context.ts";
import { runAdvisorTool } from "../lib/ai/advisor-tools.ts";
import { advisorResponse } from "../lib/ai/advisor-validation.ts";
import { artworkFor } from "../lib/courses/artwork.ts";
import { validateCourses } from "../lib/courses/validate.ts";
import { getFacets, globalSearchFields, matchesFilters, parseBrowseState, providerFilterLeavesScope } from "../lib/discovery/browse.ts";
import { formatNumber } from "../lib/format.ts";
import { createSearchIndex } from "../lib/search/bm25.ts";
import { coverageFor, requiredConcepts } from "../lib/search/concepts.ts";
import { retrieveCourses } from "../lib/search/retrieve.ts";
import { priceObservation } from "../scripts/import/incoming-fields.ts";
import { normalizePrice } from "../scripts/import/manual.ts";

const all = { kind: "all" } as const;
const catalogFor = (courses: ReturnType<typeof validateCourses>) => ({ courses, ...createSearchIndex(courses) });
const courses = validateCourses(demo);
const catalog = catalogFor(courses);

const sample = (id: string, data: object = {}) => ({
  id, title: "نمونهٔ آزمون " + id, provider: "ارائه‌دهندهٔ ساختگی آزمون",
  source_url: "https://fixture.invalid/" + id, collected_at: "2026-11-26T00:00:00Z",
  content_type: "course", price_toman: null, ...data,
});
const [full, partial, complementary, suggested, negated] = validateCourses([
  sample("synthetic-full", { title: "نمونهٔ آزمون جبر خطی و آمار", topic_ids: ["linear_algebra"],
    syllabus: ["Ordinary matrices", "Covariance", "ماتریس کواریانس", "ضریب کورلیشن"] }),
  sample("synthetic-matrices", { title: "نمونهٔ آزمون جبر ماتریسی", topic_ids: ["linear_algebra"],
    syllabus: ["ماتریس، کوواریانس", "مقدمه بر ضرب ماتریس"] }),
  sample("synthetic-correlation", { title: "نمونهٔ آزمون آمار", topic_ids: ["statistics"],
    syllabus: ["correlation", "Covariance matrix"] }),
  sample("synthetic-title-only", { title: "نمونهٔ آزمون ماتریس کوواریانس و همبستگی", topics: ["جبر خطی"], prerequisites: ["ماتریس"] }),
  sample("synthetic-not-covered", { title: "نمونهٔ آزمون جبر خطی",
    syllabus: ["Covariance matrix not covered", "پیش‌نیاز آشنایی با همبستگی"] }),
]);
const scenario = "یه دوره جبر خطی می‌خوام که ماتریس، کوواریانس، ماتریس کوواریانس و همبستگی داشته باشه.";

test("main search clears inherited scope from every route and only retains visible filters on global results", () => {
  const previous = { q: "ری‌اکت", keywords: "React", provider: "فرادرس", category: "arts",
    topic: "react", rating: "5", min_minutes: "۱۲۰" };
  const expected = retrieveCourses(catalog, parseBrowseState({ q: "پایتون" }), all).results.map(({ id }) => id);
  for (const path of ["/", "/providers/maktabkhooneh", "/categories/technology", "/categories/programming", "/topic/react", "/compare", "/results"]) {
    const fields = Object.fromEntries(globalSearchFields(path, path === "/results" ? { ...previous, provider: undefined, min_minutes: undefined } : previous));
    assert.deepEqual(fields, {});
    assert.deepEqual(retrieveCourses(catalog, parseBrowseState({ q: "پایتون", ...fields }), all).results.map(({ id }) => id), expected);
  }
  assert.deepEqual(Object.fromEntries(globalSearchFields("/results", previous)), { provider: "faradars", min_minutes: "120" });
});

test("canonical provider aliases are idempotent, conflicting selections leave scope, and the level facet appears once", () => {
  const scoped = { kind: "provider", id: "maktabkhooneh" } as const;
  const records = validateCourses([
    sample("fixture-current", { provider_id: "maktabkhooneh", level: "advanced", duration_minutes: 100 }),
    sample("fixture-missing", { provider_id: "maktabkhooneh" }),
    sample("fixture-other", { provider_id: "git_ir", level: "beginner" }),
  ]);
  const local = catalogFor(records);
  const state = parseBrowseState({ provider: ["مکتب‌خونه", "Maktabkhooneh", "maktabkhooneh"] });
  assert.deepEqual(state.filters, { provider: "maktabkhooneh" });
  assert.deepEqual(retrieveCourses(local, state, scoped).results, records.slice(0, 2));
  assert.deepEqual(retrieveCourses(local, parseBrowseState({ ...state.filters }), scoped).results, records.slice(0, 2));
  assert.equal(providerFilterLeavesScope(state, scoped.id), false);
  const next = parseBrowseState({ provider: ["maktabkhooneh", "git-ir"] });
  assert.deepEqual(next.filters, { provider: "git_ir,maktabkhooneh" });
  assert.equal(providerFilterLeavesScope(next, scoped.id), true);
  assert.deepEqual(retrieveCourses(local, next, all).results, records);
  assert.deepEqual(retrieveCourses(local, parseBrowseState({}), scoped).results, records.slice(0, 2));
  const facets = getFacets(records, { exclude_level: "beginner" });
  assert.deepEqual(facets.filter(({ key }) => key.includes("level")).map(({ key, group }) => [key, group]), [["level", "primary"]]);
  assert.equal(matchesFilters(records[0], { level: "advanced", min_minutes: "100", max_minutes: "100" }), true);
  assert.equal(matchesFilters(records[0], { min_minutes: "101" }), false);
  assert.equal(matchesFilters(records[0], { max_minutes: "99" }), false);
  assert.equal(matchesFilters(records[1], { level: "advanced" }), false);
});

test("Rial is normalized once and current Toman is distinct from the displayed original amount", () => {
  assert.equal(normalizePrice("١٬٠٣٩٬٦٠٠ ریال"), 103960);
  assert.equal(normalizePrice("۱۰۳٬۹۶۰ تومان"), 103960);
  assert.equal(formatNumber(103960), "۱۰۳٬۹۶۰");
  const url = "https://fixture.invalid/price", when = "2026-11-26T00:00:00Z";
  const row = { price_current_toman: 2499000, price_original_toman: 6000000, price_checked_at: when, price_evidence_url: url };
  const snapshot = { source_url: url, checked_timestamp: when,
    price_evidence: { url, checked_at: when, observed: "اصل ۶٬۰۰۰٬۰۰۰ (خط‌خورده) / فعلی ۲٬۴۹۹٬۰۰۰ تومان" } };
  assert.equal(priceObservation(row, snapshot, {}, null)?.amountToman, 2499000);
  assert.equal(priceObservation({ ...row, price_current_toman: 249900 }, snapshot, {}, null), null);
  const tiers = { offers: { priceCurrency: "IRR", price: { FULL: 24990000, CONTENT: 19990000 } } };
  assert.equal(priceObservation(row, snapshot, tiers, null)?.distinctOfferTiers, true);
});

test("artwork uses canonical topics before category and generic fallbacks", () => {
  assert.equal(artworkFor(courses[0]), "python");
  assert.equal(artworkFor(undefined, "linear_algebra"), "algebra");
  const [design, generic] = validateCourses([sample("design", { category_id: "graphic_design" }), sample("no-artwork")]);
  assert.equal(artworkFor(design), "design");
  assert.equal(artworkFor(generic), "general");
});

test("syllabus evidence keeps multiword concepts separate from adjacent terms and rejects unsupported coverage", () => {
  const concepts = requiredConcepts(scenario);
  assert.deepEqual(concepts, ["matrix", "covariance", "covariance_matrix", "correlation"]);
  assert.deepEqual(requiredConcepts("A course that covers covariance matrix and OOP"), ["covariance_matrix", "oop"]);
  assert.deepEqual(requiredConcepts("دوره‌ای که ترمودینامیک آماری رو آموزش بده"), ["text:ترمودینامیک آماری"]);
  assert.deepEqual(coverageFor(full, concepts).missing, []);
  assert.deepEqual(coverageFor(partial, concepts).covered, ["ماتریس", "کوواریانس"]);
  assert.deepEqual(coverageFor(complementary, concepts).covered, ["ماتریس کوواریانس", "همبستگی"]);
  assert.deepEqual(coverageFor(suggested, concepts).covered, []);
  assert.ok(coverageFor(suggested, concepts).inferred.includes("ماتریس کوواریانس"));
  assert.deepEqual(coverageFor(negated, concepts).covered, []);
  const fixture = catalogFor([suggested, partial, negated, complementary, full]);
  const matches = retrieveCourses(fixture, parseBrowseState({ q: scenario, keywords: "جبر خطی" }), all);
  assert.equal(matches.results[0], full);
  assert.ok(matches.results.indexOf(partial) < matches.results.indexOf(suggested));
  assert.ok(matches.results.indexOf(complementary) < matches.results.indexOf(suggested));
  assert.equal(fixture.search("correlation")[0].course, complementary);
  assert.deepEqual(retrieveCourses(fixture, parseBrowseState({ q: scenario, max_price: "1000000" }), all).results, []);
});

test("Persian acceptance cases keep catalog recommendations grounded and update explicit preferences", async () => {
  const ask = async (...messages: string[]) => {
    const answer = await answerAdvisor({ messages }, catalog, "demo");
    assert.ok(advisorResponse(answer));
    assert.ok(answer.courses.every((course) => courses.includes(course)));
    return answer;
  };
  const A = await ask("مهندسی کامپیوتر قبول شدم. قبل از شروع دانشگاه چی بخونم؟");
  assert.equal(A.steps.length, 0);
  assert.match(A.message, /ممکن است درس اول با زبان دیگری/u);
  assert.ok(A.courses.some((c) => c.id === "demo-python-basics"));
  const B = await ask("پایتون بلدم و می‌خوام هوش مصنوعی یاد بگیرم.");
  assert.ok(B.skills.includes("python"));
  assert.ok(B.steps.every((s) => s.topicId !== "python_beginner"));
  const C = await answerAdvisor({ messages: [scenario] }, catalogFor([partial, complementary, suggested]), "demo");
  assert.match(C.message, /پوشش کاملِ تأییدشده پیدا نشد/u);
  assert.match(C.message, /ترکیب مباحث/u);
  assert.ok(C.recommendations?.every((c) => c.missing.length));
  const D = await ask("یه دوره پایتون تا دو میلیون تومان می‌خوام که مدرک هم داشته باشه.");
  assert.deepEqual(new Set(D.courses.map((c) => c.id)), new Set(["demo-python-bootcamp", "demo-python-advanced"]));
  assert.ok(D.courses.every((c) => c.has_certificate && c.price_toman !== null && c.price_toman <= 2000000));
  const E = await ask("فقط دوره‌های رایگان و مناسب مبتدی‌ها رو معرفی کن.");
  assert.ok(E.courses.length > 0 && E.courses.every((c) => c.price_toman === 0 && c.level === "beginner"));

  const sourceFixtures = validateCourses([
    sample("fixture-maktab-python", { title: "نمونهٔ پایتون مکتب", provider_id: "maktabkhooneh", topic_ids: ["python_beginner"] }),
    sample("fixture-faradars-python", { title: "نمونهٔ پایتون فرادرس", provider_id: "faradars", topic_ids: ["python_beginner"] }),
  ]);
  const F = "از مکتب‌خونه دوره پایتون پیدا کن.";
  const scoped = await answerAdvisor({ messages: [F] }, catalogFor(sourceFixtures), "demo");
  assert.deepEqual(scoped.courses.map((c) => c.id), ["fixture-maktab-python"]);
  const G = await answerAdvisor({ messages: [F, "حالا از همه آموزشگاه‌ها بگرد."], providerId: "maktabkhooneh" },
    catalogFor(sourceFixtures), "demo");
  assert.equal(G.courses.length, 2);
  assert.equal(G.providerIds, undefined);
  const H = await answerAdvisor({ messages: ["دوره پایتون با مدرک تا ۸۰۰ هزار تومان", "این سه دوره رو با هم مقایسه کن و بگو کدوم برای من مناسب‌تره."],
    selectedIds: courses.slice(0, 3).map((c) => c.id) }, catalog, "demo");
  assert.ok(H.comparison?.recommendation?.includes(courses[1].title));
  assert.equal(H.comparison?.titles.length, 3);
  const I = await ask("می‌خوام سفالگری یاد بگیرم.");
  assert.deepEqual(I.courses, []);
  assert.match(I.message, /گزینه‌ای با این شرط‌ها پیدا نشد/u);
  const J = advisorContext(["پایتون بلدم، می‌خوام هوش مصنوعی یاد بگیرم.", "دوره با مدرک و بودجه دو میلیون تومان",
    "بودجه رو بکن ۵۰۰ هزار تومان", "پایتون بلد نیستم. می‌خوام حسابداری یاد بگیرم."]);
  assert.equal(J.goal, "accounting");
  assert.ok(!J.skills.includes("python"));
  assert.equal(J.filters.certificate, "true");
  assert.equal(J.filters.max_price, "500000");
});

test("model-selected search uses all stated concepts, keeps raw course fields local, and validates tools", async () => {
  const local = catalogFor([partial, full]);
  const context = advisorContext([scenario]);
  assert.equal(runAdvisorTool({ name: "search_courses", args: { concepts: ["invented"] } }, context, local, []), null);
  const answer = await answerAdvisor({ messages: [scenario] }, local, "demo", { model: {
    selectTools: async ({ required, context }) => {
      assert.deepEqual(required, ["search_courses"]);
      assert.ok(!context.includes(full.source_url));
      return [{ name: "search_courses", args: { concepts: ["matrix"] } }];
    },
    generate: async ({ query }) => {
      assert.ok(!query.includes(full.title) && !query.includes(full.source_url) && !query.includes(full.syllabus![0]));
      return JSON.stringify({ topics: [], guidance: "برای شروع، ضرب ماتریس و سپس مفهوم کوواریانس را مرور کنید." });
    },
  } });
  assert.ok(advisorResponse(answer));
  assert.equal(answer.source, "gemini");
  assert.deepEqual(answer.toolCalls, [{ name: "search_courses", source: "model" }]);
  assert.equal(answer.courses[0], full);
  assert.deepEqual(answer.recommendations?.[0].missing, []);
  assert.equal(answer.recommendations?.[1].missing.length, 2);
});
