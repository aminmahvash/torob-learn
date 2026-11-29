import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { catalogMode, getCourseCatalog } from "../lib/courses/catalog.ts";
import { validateCourses } from "../lib/courses/validate.ts";
import fixtures from "./fixtures/courses.test-only.json" with { type: "json" };

test("accepts production data and an empty catalog", () => {
  const raw: unknown = JSON.parse(readFileSync(new URL("../data/courses.json", import.meta.url), "utf8"));
  assert.doesNotThrow(() => validateCourses(raw));
  assert.deepEqual(validateCourses([]), []);
});

test("fills absent optional fields with null without modifying source records", () => {
  const [course] = validateCourses(fixtures);
  assert.equal(course.title, fixtures[0].title);
  assert.equal(course.description, null);
  assert.equal(course.duration_minutes, null);
  assert.equal(course.topics, null);
  assert.equal(course.has_certificate, null);
  assert.equal(course.collection_method, null);
  assert.equal(Object.hasOwn(fixtures[0], "collection_method"), false);
});

test("preserves unknown, free and paid prices with verified negative values", () => {
  const courses = validateCourses(fixtures);
  assert.deepEqual(courses.map((course) => course.price_toman), [null, 0, 450000]);
  assert.deepEqual(courses.map((course) => course.has_certificate), [null, false, true]);
});

test("reports the offending record and field for invalid data", () => {
  const valid = fixtures[0];
  const invalidCases = [
    [{ ...valid, price_toman: -1 }, /courses\/0\/price_toman/u],
    [{ ...valid, price_toman: 1.5 }, /courses\/0\/price_toman/u],
    [{ ...valid, source_url: "javascript:alert(1)" }, /courses\/0\/source_url/u],
    [{ ...valid, source_url: "https:///" }, /courses\/0\/source_url/u],
    [{ ...valid, collected_at: "2025-02-30T09:00:00Z" }, /courses\/0\/collected_at/u],
    [{ ...valid, content_type: "video" }, /courses\/0\/content_type/u],
    [{ ...valid, duration_minutes: 0 }, /courses\/0\/duration_minutes/u],
    [{ ...valid, topics: ["Python", "Python"] }, /courses\/0\/topics/u],
    [{ ...valid, title: "   " }, /courses\/0\/title/u],
    [{ ...valid, unknown: true }, /additional properties/u],
  ] as const;

  for (const [record, message] of invalidCases) {
    assert.throws(() => validateCourses([record]), message);
  }
  const { price_toman: price, ...missingPrice } = valid;
  assert.equal(price, null);
  assert.throws(() => validateCourses([missingPrice]), /required property 'price_toman'/u);
  assert.throws(() => validateCourses({}), /courses must be array/u);
});

test("rejects exact duplicate IDs", () => {
  assert.throws(
    () => validateCourses([fixtures[0], fixtures[0]]),
    /Duplicate course ID at courses\/1\/id: "fixture-python"/u,
  );
});

test("public production serves labeled demo catalog when production catalog is empty and blocks private modes", () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    TOROB_PRIVATE_DEV: process.env.TOROB_PRIVATE_DEV,
    TOROB_CATALOG: process.env.TOROB_CATALOG,
    TOROB_PUBLIC_DEMO: process.env.TOROB_PUBLIC_DEMO,
  };
  try {
    Object.assign(process.env, { NODE_ENV: "production", TOROB_PRIVATE_DEV: "true", TOROB_CATALOG: "acquisition" });
    delete process.env.TOROB_PUBLIC_DEMO;
    assert.equal(catalogMode(), "demo");
    process.env.TOROB_CATALOG = "reference";
    assert.equal(catalogMode(), "demo");
    const snapshot = getCourseCatalog();
    assert.equal(snapshot.ok, true);
    if (snapshot.ok) {
      assert.equal(snapshot.catalog.mode, "demo");
      assert.ok(snapshot.catalog.courses.length >= 12);
      assert.ok(snapshot.catalog.courses.every((course) => course.source_url.startsWith("https://torob-learn-demo.invalid/")));
    }
    process.env.TOROB_PUBLIC_DEMO = "false";
    assert.equal(catalogMode(), "production");
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
