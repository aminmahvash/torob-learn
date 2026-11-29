
import assert from "node:assert/strict";
import { test } from "node:test";
import raw from "./fixtures/redesign-courses.test-only.json" with { type: "json" };
import { validateCourses } from "../lib/courses/validate.ts";
import { browseParams, browseUrl, getFacets, inScope, matchesFilters, parseBrowseState, sortCourses } from "../lib/discovery/browse.ts";
import { categories, categoryById, categoryPath, courseProviderId, courseTopicIds, providers, suggestedTopics, topCategories, topicById, topics } from "../lib/discovery/registry.ts";

const courses = validateCourses(raw);
const [beginner, advanced, data, react, physicsA, physicsB, school, ambiguous] = courses;

test("discovery registries have stable unique identifiers, valid slugs, and resolvable relations", () => {
  for (const registry of [categories, providers, topics]) {
    assert.equal(new Set(registry.map((item) => item.id)).size, registry.length);
    assert.equal(new Set(registry.map((item) => item.slug)).size, registry.length);
    assert.ok(registry.every((item) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(item.slug)));
  }
  assert.equal(topCategories.length, 8);
  assert.deepEqual(categoryPath("deep_learning").map((category) => category.id), ["technology", "artificial_intelligence", "deep_learning"]);
  for (const topic of topics) {
    assert.ok(topic.related_ids.every((id) => topicById.has(id)));
    assert.ok(topic.category_ids.every((id) => categoryById.has(id)));
  }
});

test("supports legacy provider aliases and checks explicit registry IDs", () => {
  assert.equal(courseProviderId(react), "toplearn");
  assert.equal(courseProviderId(beginner), "faradars");
  assert.throws(() => validateCourses([{ ...raw[0], provider_id: "missing" }]), /Unknown provider ID/u);
  assert.throws(() => validateCourses([{ ...raw[0], category_id: "missing" }]), /Unknown category ID/u);
  assert.throws(() => validateCourses([{ ...raw[0], topic_ids: ["missing"] }]), /Unknown topic ID/u);
  assert.throws(() => validateCourses([{ ...raw[0], city: "تهران" }]), /requires onsite or hybrid/u);
  assert.throws(() => validateCourses([{ ...raw[1], online_format: "recorded" }]), /requires online or hybrid/u);
});

test("groups individual Physics II records according to verified educational context", () => {
  assert.deepEqual(courseTopicIds(physicsA), ["physics_2_university"]);
  assert.deepEqual(courseTopicIds(physicsB), ["physics_2_university"]);
  assert.deepEqual(courseTopicIds(school), ["physics_2_school"]);
  assert.deepEqual(courseTopicIds(ambiguous), []);
  assert.deepEqual(courseTopicIds({ ...physicsA, title: "فیزیک ۲ دبیرستان" }), []);
  assert.equal(inScope(physicsA, { kind: "topic", id: "physics_2_school" }), false);
  assert.equal(inScope(physicsB, { kind: "topic", id: "physics_2_university" }), true);
  assert.notEqual(physicsA.id, physicsB.id);
});

test("uses explicit topic IDs and conservative legacy Python mapping", () => {
  assert.deepEqual(courseTopicIds(beginner), ["python_beginner"]);
  assert.deepEqual(courseTopicIds(advanced), ["python_advanced"]);
  assert.deepEqual(courseTopicIds(data), ["python_data"]);
  assert.deepEqual(courseTopicIds({ ...advanced, topic_ids: [] }), []);
  assert.equal(inScope(data, { kind: "category", id: "technology" }), true);
  assert.equal(inScope(data, { kind: "provider", id: "faradars" }), false);
  assert.ok(suggestedTopics("PYTHON", []).some((topic) => topic.id === "python_web"));
  assert.deepEqual(suggestedTopics("فیزیک ۲", []).map((topic) => topic.id), ["physics_2_university", "physics_2_school"]);
});

test("applies conjunctive filters without silently relaxing unknown or contradictory constraints", () => {
  assert.deepEqual(courses.filter((course) => matchesFilters(course, { pricing: "free" })), [beginner]);
  assert.deepEqual(courses.filter((course) => matchesFilters(course, { max_price: "1000000", certificate: "true", project: "true" })), [advanced]);
  assert.equal(matchesFilters(beginner, { pricing: "free", min_price: "1" }), false);
  assert.equal(matchesFilters(react, { pricing: "free" }), false);
  assert.equal(matchesFilters(react, { certificate: "false" }), false);
  assert.equal(matchesFilters(advanced, { delivery: "online", city: "تهران" }), false);
  assert.equal(matchesFilters(advanced, { delivery: "onsite", city: "تهران" }), true);
  assert.equal(matchesFilters(data, { online_format: "recorded", province: "اصفهان" }), true);
  assert.equal(matchesFilters(advanced, { updated_after: "2024-12-01", syllabus: "تست نرم‌افزار" }), true);
});

test("round-trips URL search state with Persian amounts and valid dates", () => {
  const state = parseBrowseState({ q: " پایتون & Python ", max_price: "۱٬۰۰۰٬۰۰۰", project: "true", certificate: "true",
    sort: "price_asc", category: "programming", updated_after: "۲۰۲۵-۰۱-۰۱" });
  assert.equal(state.filters.max_price, "1000000");
  assert.equal(state.filters.updated_after, "2025-01-01");
  assert.equal(state.filters.certificate, "true");
  assert.deepEqual(parseBrowseState(Object.fromEntries(browseParams(state))), state);
  assert.equal(new URL(browseUrl("/results", state), "https://example.invalid/").searchParams.get("q"), "پایتون & Python");
  assert.deepEqual(parseBrowseState({ max_price: "-1", min_price: "1,,20", certificate: "yes", updated_after: "2025-02-31" }).filters, {});
});

test("sorts known values first and exposes facets only where catalog data is available", () => {
  assert.deepEqual(sortCourses([react, beginner, data, advanced], "price_desc"), [data, advanced, beginner, react]);
  assert.deepEqual(sortCourses([react, data, beginner], "duration_asc"), [beginner, data, react]);
  assert.deepEqual(getFacets([], {}), []);
  assert.ok(!getFacets([react], {}).some((facet) => facet.key === "min_price" || facet.key === "province"));
  assert.ok(getFacets([advanced], {}).some((facet) => facet.key === "province"));
  assert.ok(getFacets([beginner], {}, [beginner, advanced]).some((facet) => facet.key === "provider"));
});
