
import assert from "node:assert/strict";
import { test } from "node:test";
import { readAcquisitionReview } from "../lib/courses/acquisition-review.ts";
import { matchesFilters } from "../lib/discovery/browse.ts";
import { adaptIncoming } from "../scripts/import/incoming.ts";
import { publicationReasons } from "../scripts/import/verification.ts";

const url = "https://maktabkhooneh.org/course/test-only/";
const when = "2025-06-04T09:00:00+03:30";
const raw = {
  course_id: "incoming-test-only", provider_id: "maktabkhooneh", title_fa: "آموزش پایتون مقدماتی",
  url, source_url: url, content_type: "course", category_ids: ["programming"], topic_ids: ["python-fundamentals", "unregistered"],
  price_current_toman: 0, price_original_toman: 500, is_free: true, has_certificate: true,
  price_checked_at: when, collected_at: when, price_evidence_url: url, availability_status: "available",
  publication_status: "pending", syllabus_topics: ["Unverified keyword"],
};
const evidence = {
  course_id: raw.course_id, checked_timestamp: when, source_url: url, http_status: 200,
  observed_source_metadata: { offers: { price: { FULL: 0, CONTENT: 5000 }, priceCurrency: "IRR" } },
  price_evidence: { url, checked_at: when, observed: "Offer tiers in IRR" },
};

test("local acquisition preview keeps zero observed offers outside free, price and certificate filters", () => {
  const preview = adaptIncoming([raw], [evidence], [], []);
  const [entry] = preview.normalized;
  assert.equal(entry.course.collected_at, when);
  assert.equal(entry.course.price_toman, null);
  assert.equal(entry.course.original_price_toman, null);
  assert.equal(entry.course.has_certificate, null);
  assert.equal(entry.course.syllabus, null);
  assert.deepEqual(entry.course.topic_ids, ["python_beginner"]);
  assert.deepEqual(preview.summary.unresolved_topics.ids, ["unregistered"]);
  assert.deepEqual(publicationReasons(entry.course, entry.verification),
    ["availability_unverified", "publication_pending"]);
  const { courses, observations } = readAcquisitionReview(preview.preview);
  assert.deepEqual(observations.get(entry.course.id), { amountToman: 0, checkedAt: when, distinctOfferTiers: true });
  for (const filter of [{ pricing: "free" }, { max_price: "1000" }, { certificate: "true" }]) {
    assert.equal(matchesFilters(courses[0], filter), false);
  }
  assert.throws(() => readAcquisitionReview({
    ...preview.preview, courses: [{ ...courses[0], price_toman: 0 }],
  }), /unknown canonical terms/u);
});

test("keeps existing review decisions, omits restricted rows, and rejects ambiguous evidence", () => {
  const first = adaptIncoming([raw], [evidence], [], []);
  const repeated = adaptIncoming([raw], [evidence], first.manual, []);
  assert.deepEqual(repeated.manual, first.manual);
  assert.deepEqual(repeated.preview, first.preview);
  assert.equal(repeated.summary.appended, 0);
  const restricted = adaptIncoming([{ ...raw, publication_status: "pending_restricted" }], [evidence], [], []);
  assert.equal(restricted.normalized[0].verification.publication.status, "restricted");
  assert.deepEqual(restricted.preview.courses, []);
  assert.equal(adaptIncoming([raw], [evidence, evidence], [], []).summary.rejected, 1);
});
