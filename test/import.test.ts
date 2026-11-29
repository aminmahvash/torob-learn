
import assert from "node:assert/strict";
import { test } from "node:test";
import { importCourseReferences } from "../scripts/import/catalog.ts";
import { parseMarkdownIndex } from "../scripts/import/markdown.ts";
import { readSubmittedTargets } from "../scripts/import/submitted-targets.ts";
import { inScope, matchesFilters } from "../lib/discovery/browse.ts";

const collectedAt = "2025-03-01T12:00:00.000Z";

test("parses heading hierarchies, balanced links, optional credits, and index notes", () => {
  const items = parseMarkdownIndex([
    '<div dir="rtl" markdown="1">',
    "### Index",
    "* [JavaScript](#javascript)",
    "### JavaScript",
    "#### React",
    "* [مبانی [ری‌اکت] \\| React&rlm;](https://youtube.com/playlist?list=PLfixture) - Name (Studio)&lrm; *(نیاز به ثبت نام دارد)*",
    '### <a id="csharp"></a>C\\#',
    "* [آموزش C#](https://example.invalid/path/(balanced)?a=1&amp;b=2)",
    "</div>",
  ].join("\r\n"));
  assert.equal(items.length, 2);
  assert.deepEqual(items[0], {
    title: "مبانی [ری‌اکت] | React", instructor: "Name (Studio)",
    url: "https://youtube.com/playlist?list=PLfixture",
    topics: ["JavaScript", "React"], locator: "6", note: "نیاز به ثبت نام دارد",
  });
  assert.deepEqual(items[1].topics, ["C#"]);
  assert.equal(items[1].instructor, null);
  assert.equal(items[1].url, "https://example.invalid/path/(balanced)?a=1&b=2");
});

test("rejects an incomplete link rather than silently losing a listing", () => {
  assert.throws(
    () => parseMarkdownIndex("### Python\n* [Broken](https://example.invalid/open("),
    /Unclosed link at Markdown line 2/u,
  );
});

test("deduplicates playlist identities, preserves original links, and flags unresolved references", () => {
  const { courses, provenance, omissions } = importCourseReferences(parseMarkdownIndex([
    "### Python",
    "* [آموزش رایگان پایتون از صفر](https://youtube.com/playlist?list=PLfixture) - Example Creator",
    "* [Playlist alias](https://www.youtube.com/watch?v=sample&list=PLfixture)",
    "* [URL shortener](https://b2n.ir/example)",
    "* [Deceptive URL](https://toplearn.com@evil.example/course)",
    "* [Distinct provider](https://toplearn.com.evil.example/course)",
  ].join("\n")), collectedAt);

  assert.equal(courses.length, 2);
  const [course, unknown] = courses;
  assert.equal(course.source_url, "https://youtube.com/playlist?list=PLfixture");
  assert.equal(course.provider_id, "youtube");
  assert.equal(course.content_type, "playlist");
  assert.equal(course.price_toman, null);
  assert.equal(course.language, null);
  assert.equal(course.duration_minutes, null);
  assert.equal(course.has_certificate, null);
  assert.equal(course.rating, null);
  assert.equal(matchesFilters(course, { pricing: "free" }), false);
  assert.equal(inScope(course, { kind: "topic", id: "python_beginner" }), true);
  assert.equal(inScope(course, { kind: "category", id: "technology" }), true);
  assert.equal(unknown.provider_id, null);
  assert.equal(unknown.provider, "toplearn.com.evil.example");
  assert.equal(provenance[0].course_id, course.id);
  assert.deepEqual(omissions.map((omission) => omission.reason), ["duplicate", "unresolved_short_link", "invalid_url"]);
});

test("holds identities stable when display metadata changes and maps existing topic IDs", () => {
  const { courses } = importCourseReferences(parseMarkdownIndex([
    "### Machine Learning",
    "* [درس یادگیری ماشین](https://maktabkhooneh.org/course/example#module)",
    "### Django",
    "* [جنگو](https://example.invalid/django)",
  ].join("\n")), collectedAt);
  const updated = importCourseReferences(parseMarkdownIndex(
    "### Machine Learning\n* [عنوان تازه](https://www.maktabkhooneh.org/course/example)",
  ), collectedAt);
  assert.equal(updated.courses[0].id, courses[0].id);
  assert.equal(courses[0].provider_id, "maktabkhooneh");
  assert.deepEqual(courses[0].topic_ids, ["machine_learning"]);
  assert.deepEqual(courses[1].topic_ids, ["python_web"]);
  assert.deepEqual(courses[1].topics, ["Django", "Python"]);
});

test("stages submitted targets without turning search, collection or package links into courses", () => {
  const urls = [
    "https://www.youtube.com/results?search_query=python",
    "https://faradars.org/how-to-learn/example",
    "https://www.classino.com/packagesDetails?id=fixture",
    "https://toplearn.com/c/fixture",
    "https://sabzlearn.ir/course/example/",
    "https://www.sabzlearn.ir/course/example/#lesson",
    "https://sabzlearn.ir@elsewhere.invalid/course/example/",
  ];
  const input = [
    "توضیح کوتاه",
    ...urls.flatMap((url, index) => [String(index + 1), "عنوان پلتفرم", "دوره رایگان", "دوره", url, "باز شد", "ادعای فرستنده"]),
  ].join("\r\n");
  const result = readSubmittedTargets(input, [{
    source_url: urls[4], id: "index-id", category_id: "programming", topic_ids: ["python_beginner"],
  }]);
  assert.deepEqual(result.map((row) => row.target_kind), [
    "search", "learning_path", "package", "shortlink", "candidate", "candidate", "invalid_url",
  ]);
  assert.equal(result[4].provider_id, "sabzlearn");
  assert.deepEqual(result[4].indexed_reference, { course_id: "index-id", category_id: "programming", topic_ids: ["python_beginner"] });
  assert.equal(result[5].duplicate_of_row, 5);
  assert.equal(result[6].provider_id, null);
  assert.ok(result.every((row) => !("price_toman" in row) && !("verification" in row)));
  assert.throws(() => readSubmittedTargets(input.replace(/ادعای فرستنده$/u, ""), []), /seven-column/u);
});
