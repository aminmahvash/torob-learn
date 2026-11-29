
import assert from "node:assert/strict";
import { test } from "node:test";
import { validateCourses } from "../lib/courses/validate.ts";
import { inScope, matchesFilters, parseBrowseState, sortCourses } from "../lib/discovery/browse.ts";
import { createSearchIndex } from "../lib/search/bm25.ts";
import { importManual, normalizeDuration, normalizePrice } from "../scripts/import/manual.ts";
import { linkIndexEvidence, mergeCatalog, planPublication, type IndexEntry } from "../scripts/import/merge.ts";
import { unverified, type Verification } from "../scripts/import/verification.ts";
import fixture from "./fixtures/catalog-manual.test-only.json" with { type: "json" };

const snapshot = importManual(fixture);
const items = snapshot.entries;
const [free, paid, unknown, mlBudget, mlHigh, physicsA, physicsB, school] = items;
const now = new Date("2025-06-04T09:00:00Z");

test("manual workflow supports empty input and schema-normalizes legitimate snapshots", () => {
  assert.deepEqual(importManual([]), { entries: [], issues: [] });
  assert.deepEqual(snapshot.issues, []);
  assert.equal(items.length, 8);
  assert.equal(paid.course.provider, "فرادرس");
  assert.equal(paid.course.collection_method, "manual");
  assert.equal(paid.provenance, "manual_snapshot");
  assert.equal(paid.course.price_toman, 1200000);
  assert.equal(paid.course.duration_minutes, 150);
  assert.equal(mlBudget.course.price_toman, 1800000);
  assert.equal(free.course.duration_minutes, 90);
  assert.equal(unknown.course.price_toman, null);
});

test("normalizes Persian and Arabic amounts and durations without rounding invalid inputs", () => {
  assert.equal(normalizePrice("١٬٢٣٠ ریال"), 123);
  assert.equal(normalizePrice("۰"), 0);
  assert.equal(normalizePrice(null), null);
  assert.equal(normalizeDuration("۱٫۵ ساعت"), 90);
  assert.equal(normalizeDuration("١:٠٥"), 65);
  assert.throws(() => normalizePrice("۱۲۳ ریال"), /safe integer/u);
  assert.throws(() => normalizePrice("رایگان"), /integer amount/u);
  assert.throws(() => normalizePrice("۹۰,,۰۰۰"), /safe integer/u);
  assert.throws(() => normalizeDuration("۱ ساعت و ۹۹ دقیقه"), /duration_minutes/u);
});

test("manual validation reports missing evidence, invalid fields and inconsistent provider domains", () => {
  const bad = importManual([
    { course: { ...fixture[0].course, price_toman: 0 }, verification: unverified() },
    { ...fixture[1], course: { ...fixture[1].course, topic_ids: ["not_a_topic"] } },
    { ...fixture[2], course: { ...fixture[2].course, source_url: "https://foreign.example/anything" } },
    { ...fixture[3], course: { ...fixture[3].course, provider_id: "not_a_provider" } },
    { ...fixture[4], course: { ...fixture[4].course, category_id: "not_a_category" } },
  ]);
  assert.deepEqual(bad.entries, []);
  assert.deepEqual(bad.issues.map(({ record }) => record), [1, 2, 3, 4, 5]);
  for (const [index, evidence] of ["zero price", "topic_ids", "provider domain", "provider_id", "category_id"].entries()) {
    assert.ok(bad.issues[index].reason.includes(evidence));
  }
});

test("detects duplicates by both stable identity and canonical URL", () => {
  const { issues } = importManual([
    fixture[0],
    { ...fixture[0], course: { ...fixture[0].course, source_url: fixture[0].course.source_url + "/different" } },
    { ...fixture[0], course: { ...fixture[0].course, id: "another-id", source_url: fixture[0].course.source_url.replace("toplearn.com", "www.toplearn.com") + "#section" } },
  ]);
  assert.match(issues[0].reason, /course.id duplicates/u);
  assert.match(issues[1].reason, /course.source_url duplicates/u);
});

test("merges verified prices without changing the index ID or losing source attribution", () => {
  const index: IndexEntry = {
    course: { ...paid.course, id: "index-match", instructor: null, price_toman: null },
    verification: unverified(), record: { locator: "11" },
  };
  const merged = mergeCatalog([index], [paid]);
  assert.equal(merged.courses.length, 1);
  assert.equal(merged.courses[0].id, "index-match");
  assert.equal(merged.courses[0].price_toman, 1200000);
  assert.equal(merged.provenance[0].index?.record.locator, "11");
  assert.equal(merged.provenance[0].manual_snapshot?.id, paid.course.id);
  assert.equal(merged.provenance[0].verification.price_evidence_url, paid.verification.price_evidence_url);
  assert.deepEqual(merged.provenance[0].conflicts, []);
  const retained = mergeCatalog([{ ...index, course: { ...index.course, price_toman: paid.course.price_toman },
    verification: paid.verification }], [{ ...paid, course: { ...paid.course, price_toman: null } }]);
  assert.equal(retained.courses[0].price_toman, paid.course.price_toman);
  assert.equal(planPublication(merged.courses, merged.provenance, now).eligible.length, 1);
});

test("reports unresolved conflicts and refuses publication of affected records", () => {
  const earlier: IndexEntry = {
    course: { ...paid.course, id: "index-conflict", price_toman: 123, title: "Earlier title" },
    verification: paid.verification, record: { locator: "22" },
  };
  const conflicted = mergeCatalog([earlier], [paid]);
  assert.equal(conflicted.provenance[0].conflicts.length, 2);
  assert.deepEqual(planPublication(conflicted.courses, conflicted.provenance, now).excluded[0].reasons, ["conflicting_metadata"]);
  const collision = mergeCatalog([earlier], [{ ...paid, course: { ...paid.course, id: earlier.course.id,
    source_url: paid.course.source_url + "/different" } }]);
  assert.equal(collision.courses.length, 0);
  assert.equal(collision.skippedConflicts.length, 2);
});

test("validates playlist proofs separately from metadata and expiry", () => {
  const [playlist] = validateCourses([{
    id: "youtube-demo", title: "Test playlist", provider: "یوتیوب", provider_id: "youtube",
    source_url: "https://www.youtube.com/playlist?list=PLtest", content_type: "playlist",
    price_toman: null, collected_at: "2025-06-01T12:00:00Z",
  }]);
  const attribution = [{ course_id: playlist.id, source_url: playlist.source_url }];
  const proof: Verification = {
    ...free.verification, method: "manual_browser",
    playlist: { exists: true, visibility: "public", playback: "all" },
    free_verification_method: "manual_playback",
  };
  const observation = { course_id: playlist.id, source_url: playlist.source_url, price_toman: 0, verification: proof };
  assert.throws(() => linkIndexEvidence([playlist], attribution, [
    { ...observation, verification: { ...proof, playlist: { ...proof.playlist, playback: "partial" } } },
  ]), /all course playback/u);
  const good = mergeCatalog(linkIndexEvidence([playlist], attribution, [observation]), []);
  assert.equal(planPublication(good.courses, good.provenance, now).eligible.length, 1);
  const stale = mergeCatalog([{ course: playlist, record: attribution[0], verification: {
    ...proof, method: "youtube_api", checked_at: "2025-04-01T00:00:00Z",
  } }], []);
  assert.deepEqual(planPublication(stale.courses, stale.provenance, now).excluded[0].reasons, ["youtube_api_evidence_expired"]);
});

test("search uses strict price, certificate, language, duration and provider filters", () => {
  const courses = items.map(({ course }) => course);
  const python = createSearchIndex(courses).search("آموزش پایتون").map(({ course }) => course);
  const apply = (params: Parameters<typeof parseBrowseState>[0]) => python
    .filter((course) => matchesFilters(course, parseBrowseState(params).filters)).map((course) => course.id);
  assert.deepEqual(apply({ pricing: "free" }), [free.course.id]);
  assert.deepEqual(apply({ min_price: "۱", max_price: "۲٬۰۰۰٬۰۰۰", certificate: "true",
    language: "fa", max_minutes: "۱۵۰", provider: "faradars" }), [paid.course.id]);
  assert.equal(matchesFilters(unknown.course, { max_price: "2000000" }), false);
  assert.equal(matchesFilters(unknown.course, { certificate: "true" }), false);
  assert.deepEqual(sortCourses([unknown.course, free.course, paid.course], "price_desc").map((course) => course.id),
    [paid.course.id, free.course.id, unknown.course.id]);
});

test("keeps university course alternatives distinct from school courses and other providers", () => {
  const merged = mergeCatalog([], [physicsA, physicsB, school, mlBudget, mlHigh]);
  assert.equal(merged.courses.length, 5);
  assert.deepEqual(merged.courses.filter((course) => inScope(course, { kind: "topic", id: "physics_2_university" }))
    .map((course) => [course.provider_id, course.price_toman, course.instructor]),
    [["faradars", 950000, "مدرس آزمایشی الف"], ["maktabkhooneh", 1400000, "مدرس آزمایشی ب"]]);
  assert.equal(merged.courses.filter((course) => inScope(course, { kind: "topic", id: "machine_learning" })).length, 2);
});
