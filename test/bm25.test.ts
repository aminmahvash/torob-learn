import assert from "node:assert/strict";
import { test } from "node:test";
import { validateCourses } from "../lib/courses/validate.ts";
import { createSearchIndex } from "../lib/search/bm25.ts";
import fixtures from "./fixtures/courses.test-only.json" with { type: "json" };

const courses = validateCourses(fixtures);

test("finds relevant matches in titles, descriptions and topics across scripts", () => {
  const index = createSearchIndex(courses);
  assert.deepEqual(index.search("آموزش پایــتون").map(({ course }) => course.id), ["fixture-python", "fixture-ml"]);
  assert.deepEqual(index.search("NUMPY").map(({ course }) => course.id), ["fixture-ml"]);
  assert.deepEqual(index.search("جاوااسکریپت").map(({ course }) => course.id), ["fixture-react"]);
  assert.deepEqual(index.search("Machine Learning").map(({ course }) => course.id), ["fixture-ml"]);
  assert.equal(index.search("Python")[0].course, courses[0]);
});

test("uses BM25 term frequency, document frequency and average length", () => {
  const index = createSearchIndex([
    { id: "a", title: "Python Python SQL", description: null, topics: null },
    { id: "b", title: "SQL", description: null, topics: null },
  ]);
  const [hit] = index.search("Python");
  const expected = Math.log(2) * 2 * 2.2 / (2 + 1.2 * (0.25 + 0.75 * 3 / 2));
  assert.equal(hit.course.id, "a");
  assert.ok(Math.abs(hit.score - expected) < 1e-12);
  assert.ok(hit.score > index.search("SQL").find(({ course }) => course.id === "a")!.score);
  assert.deepEqual(index.search("Python پایتون"), [hit]);
});

test("returns no matches for blank, punctuation-only, unrelated queries and empty indexes", () => {
  const index = createSearchIndex(courses);
  for (const query of ["", "   ", "؟!", "آموزش", "آموزش نگهداری فیل آفریقایی"]) {
    assert.deepEqual(index.search(query), []);
  }
  assert.deepEqual(createSearchIndex([]).search("Python"), []);
  assert.deepEqual(createSearchIndex([{ id: "blank", title: "!", description: null, topics: null }]).search("Python"), []);
});

test("breaks ties by ID regardless of input order and returns repeatable results", () => {
  const index = createSearchIndex([
    { ...courses[0], id: "z" },
    { ...courses[0], id: "a" },
  ]);
  const first = index.search("Python");
  assert.deepEqual(first.map(({ course }) => course.id), ["a", "z"]);
  assert.deepEqual(index.search("پایتون"), first);
});
