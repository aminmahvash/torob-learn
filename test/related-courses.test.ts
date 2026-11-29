
import assert from "node:assert/strict";
import { test } from "node:test";
import { answerAdvisor } from "../lib/ai/advisor.ts";
import { advisorRequest, advisorResponse } from "../lib/ai/advisor-validation.ts";
import { compareCourses } from "../lib/courses/compare.ts";
import { pricePerInstructionHour, publishedCourseEvidence } from "../lib/courses/evidence.ts";
import { courseHref, courseIdFromPath } from "../lib/courses/links.ts";
import { findRelatedCourses, parseRelatedBrowseState } from "../lib/courses/related.ts";
import { validateCourses, type Course } from "../lib/courses/validate.ts";
import { createSearchIndex } from "../lib/search/bm25.ts";
import { importManual } from "../scripts/import/manual.ts";
import raw from "./fixtures/catalog-manual.test-only.json" with { type: "json" };

const [freeEntry, paidEntry, unknownEntry] = importManual(raw).entries;
const { course: free } = freeEntry;
const { course: paid } = paidEntry;
const { course: unknown } = unknownEntry;
const anchor: Course = { ...paid, id: "fixture-python-anchor", title: "آموزش برنامه‌نویسی پایتون مقدماتی", price_toman: 900000, level: "beginner",
  syllabus: ["Matrices", "Covariance matrix"] };

const cheap: Course = { ...paid, id: "test-course-cheap", price_toman: 250000, level: "beginner",
  syllabus: ["ماتریس ها", "ماتریس کواریانس", "همبستگی"], duration_minutes: 120 };
const wrongCoverage: Course = { ...paid, id: "test-plain-matrix", price_toman: 650000, level: "beginner",
  syllabus: ["Ordinary matrices", "Matrix, covariance"], duration_minutes: 170 };
const advanced: Course = { ...paid, id: "fixture-python-advanced", title: "آموزش پایتون پیشرفته", topic_ids: ["python_advanced"],
  price_toman: 800000, level: "advanced" };
const differentLevel: Course = { ...paid, id: "fixture-level-conflict", price_toman: 100000, level: "advanced" };
const django: Course = { ...paid, id: "fixture-django", title: "آموزش Django و ساخت سایت", category_id: "web_development", topic_ids: [] };
const unrelatedProgramming: Course = { ...paid, id: "fixture-other-programming", title: "آموزش کامپیوتر و برنامه‌نویسی به زبان ++C",
  topic_ids: [], level: null };
const generic: Course = { ...unknown, id: "fixture-generic-python", title: "آموزش جامع برنامه‌نویسی پایتون برای شروع کار",
  topic_ids: [], level: null };
const isolated: Course = { ...unknown, id: "fixture-only-accounting", title: "آموزش حسابداری", category_id: "finance", topic_ids: ["accounting"] };
const courses = validateCourses([anchor, advanced, unknown, cheap, django, unrelatedProgramming, paid, free, differentLevel, generic, isolated, wrongCoverage]);
const catalog = { courses, ...createSearchIndex(courses) };

test("course URLs round-trip Unicode identifiers and reject unrelated or malformed advisor routes", () => {
  const id = "دوره-پایتون";
  assert.equal(courseIdFromPath(courseHref(id)), id);
  assert.equal(courseIdFromPath("/results"), null);
  assert.equal(courseIdFromPath("/courses/%2Fprivate"), null);
  assert.equal(courseIdFromPath("/courses/%"), null);
  assert.equal(advisorRequest({ messages: ["مشابه این دوره"], courseId: id }), true);
  assert.equal(advisorRequest({ messages: ["مشابه این دوره"], courseId: "https://example.invalid" }), false);
});

test("related courses cross provider boundaries, distinguish levels, and order canonical prices with unknown last", () => {
  const result = findRelatedCourses(catalog, anchor.id)!;
  assert.deepEqual(result.comparable.map(({ course }) => course.price_toman), [0, 250000, 650000, 1200000, null]);
  assert.ok(result.comparable.some(({ course }) => course.provider_id === "maktabkhooneh"));
  const ids = [...result.comparable, ...result.related].map(({ course }) => course.id);
  assert.ok(!ids.includes(anchor.id));
  assert.ok(!ids.includes(django.id));
  assert.ok(!ids.includes(unrelatedProgramming.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(result.related.find(({ course }) => course.id === differentLevel.id)?.reason, "موضوع مشترک با سطح متفاوت");
  assert.ok(result.related.some(({ course }) => course.id === advanced.id));
  assert.ok(result.related.some(({ course }) => course.id === generic.id));
  const alone = findRelatedCourses(catalog, isolated.id)!;
  assert.deepEqual([...alone.comparable, ...alone.related], []);
  assert.equal(findRelatedCourses(catalog, "missing"), null);
});

test("topic matching respects academic context and keeps unsupported syllabus coverage out", () => {
  const [university, high, ambiguous] = validateCourses([
    { ...paid, id: "university", title: "فیزیک ۲", category_id: "basic_sciences", topic_ids: ["physics_2_university"] },
    { ...paid, id: "high", title: "فیزیک ۲", category_id: "high_school", topic_ids: ["physics_2_school"] },
    { ...paid, id: "ambiguous", title: "فیزیک ۲", category_id: null, topic_ids: [] },
  ]);
  const physics = [university, high, ambiguous];
  const matches = findRelatedCourses({ courses: physics, ...createSearchIndex(physics) }, university.id)!;
  assert.deepEqual([...matches.comparable, ...matches.related], []);

  const strict = findRelatedCourses(catalog, anchor.id, { sameSyllabus: true, filters: { certificate: "true" } })!;
  assert.deepEqual(strict.comparable.map(({ course }) => course.id), [cheap.id]);
  const missing = findRelatedCourses(catalog, unknown.id, { sameSyllabus: true })!;
  assert.deepEqual([...missing.comparable, ...missing.related], []);
});

test("related filters reuse verified-price, provider, certificate, difficulty and duration constraints", () => {
  assert.deepEqual(parseRelatedBrowseState({ q: "unrelated", category: "arts", provider: ["فرادرس", "مکتب‌خونه"], max_price: "۶۵۰٬۰۰۰" }), {
    query: "", category: undefined, sort: "price_asc", filters: { provider: "faradars,maktabkhooneh", max_price: "650000" },
  });
  assert.deepEqual(findRelatedCourses(catalog, anchor.id, { filters: { pricing: "free" } })!.comparable.map(({ course }) => course.id), [free.id]);
  const result = findRelatedCourses(catalog, anchor.id, {
    filters: { provider: "faradars", max_price: "650000", min_price: "200000", certificate: "true",
      level: "beginner", min_minutes: "120", max_minutes: "170" }, sort: "duration_desc",
  })!;
  assert.deepEqual(result.comparable.map(({ course }) => course.id), [wrongCoverage.id, cheap.id]);
  assert.deepEqual(result.related, []);
  assert.deepEqual(compareCourses(courses, [anchor.id, cheap.id, free.id])?.map(({ id }) => id), [anchor.id, cheap.id, free.id]);
  assert.deepEqual(compareCourses(courses, [anchor.id, cheap.id])?.map(({ id }) => id), [anchor.id, cheap.id]);
});

test("price per instructional hour requires matching publication, price and duration evidence", () => {
  const row = (entry: typeof paidEntry) => ({
    course_id: entry.course.id, source_url: entry.course.source_url, verification: entry.verification, index: null,
    manual_snapshot: { id: entry.course.id, source_url: entry.course.source_url, collected_at: entry.course.collected_at, verification: entry.verification },
  });
  const manifest = { catalog_sha256: "fixture", records: [row(paidEntry), row(freeEntry)] };
  const records = [paid, free];
  const evidence = publishedCourseEvidence(manifest, "fixture", records);
  assert.equal(pricePerInstructionHour(paid, evidence.get(paid.id)), 480000);
  assert.equal(pricePerInstructionHour(free, evidence.get(free.id)), 0);
  assert.equal(pricePerInstructionHour(paid), null);
  assert.equal(pricePerInstructionHour({ ...paid, duration_minutes: 0 }, evidence.get(paid.id)), null);
  assert.equal(pricePerInstructionHour({ ...paid, price_toman: null }, evidence.get(paid.id)), null);
  assert.equal(publishedCourseEvidence(manifest, "wrong-checksum", records).size, 0);
  const mixed = publishedCourseEvidence({ ...manifest, records: [{ ...row(paidEntry), index: {} }] }, "fixture", records);
  assert.equal(pricePerInstructionHour(paid, mixed.get(paid.id)), null);
});

test("advisor uses the active course or explicit comparison and respects recorded differences", async () => {
  const ask = async (messages: string[], courseId: string | null = anchor.id, selectedIds?: string[]) => {
    const result = await answerAdvisor({ messages, courseId: courseId ?? undefined, selectedIds }, catalog, "production");
    assert.ok(advisorResponse(result));
    assert.ok(result.courses.every((course) => courses.includes(course)));
    return result;
  };
  const similar = await ask(["دوره‌های مشابه این دوره پایتون رو پیدا کن."]);
  assert.equal(similar.courseContext?.href, courseHref(anchor.id));
  assert.deepEqual(similar.toolCalls, [{ name: "search_courses", source: "rules" }]);
  assert.ok(similar.courses.every(({ id }) => id !== anchor.id));
  assert.ok(similar.courses.length);

  const cheaper = await ask(["کدوم دوره ارزون‌تره؟"], null, [cheap.id, free.id, unknown.id]);
  assert.equal(cheaper.courses[0].id, free.id);
  assert.match(cheaper.message, /کمترین قیمت تأییدشده/u);
  const freeOnly = await ask(["یه جایگزین رایگان برای این دوره پیدا کن."]);
  assert.deepEqual(freeOnly.courses.map(({ id }) => id), [free.id]);
  const updated = await ask(["دوره‌های مشابه این دوره رو پیدا کن.", "فقط زیر ۵۰۰ هزار تومان"]);
  assert.ok(updated.courses.length && updated.courses.every(({ price_toman }) => price_toman !== null && price_toman < 500000));
  const same = await ask(["دوره‌ای می‌خوام که همین مباحث رو داشته باشه ولی مدرک هم بده."]);
  assert.deepEqual(same.courses.map(({ id }) => id), [cheap.id]);
  const size = await ask(["کدوم دوره سرفصل‌های بیشتری داره؟"], null, [cheap.id, wrongCoverage.id]);
  assert.equal(size.courses[0].id, cheap.id);
  assert.match(size.message, /معیار کیفیت دوره نیست/u);
  const noEvidence = await ask(["این دوره با همین مباحث و مدرک رو پیدا کن"], unknown.id);
  assert.deepEqual(noEvidence.courses, []);
  assert.match(noEvidence.message, /سرفصل دورهٔ انتخاب‌شده ثبت نشده/u);
});
