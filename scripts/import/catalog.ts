
import { createHash } from "node:crypto";
import { validateCourses } from "../../lib/courses/validate.ts";
import { courseUrlKey, hostKey, parseCourseUrl, providersByDomain, youtubePlaylistId } from "./identity.ts";
import { normalizePersian } from "../../lib/search/normalize.ts";
import type { CourseReference } from "./types.ts";

const shorteners = new Set(["b2n.ir"]);
const classifications: Record<string, { category: string; topic?: string }> = {
  ansible: { category: "devops" },
  blockchain: { category: "technology" },
  c: { category: "programming" },
  "c#": { category: "programming" },
  git: { category: "programming" },
  "html and css": { category: "web_development" },
  java: { category: "programming" },
  javascript: { category: "programming" },
  react: { category: "web_development", topic: "react" },
  "vue.js": { category: "web_development" },
  kotlin: { category: "programming" },
  linux: { category: "technology" },
  "machine learning": { category: "machine_learning", topic: "machine_learning" },
  network: { category: "technology" },
  php: { category: "web_development" },
  codeigniter: { category: "web_development" },
  laravel: { category: "web_development" },
  yii: { category: "web_development" },
  python: { category: "programming" },
  django: { category: "web_development", topic: "python_web" },
  fastapi: { category: "web_development", topic: "python_web" },
  flask: { category: "web_development", topic: "python_web" },
  storage: { category: "technology" },
  "web development": { category: "web_development" },
};

function classify(reference: CourseReference) {
  const title = normalizePersian(reference.title);
  const topic = normalizePersian(reference.topics.at(-1) ?? "");
  const classification = Object.hasOwn(classifications, topic) ? classifications[topic] : undefined;
  let topicId = classification?.topic;
  if (topic === "python") {
    if (/(?:^|[^\p{L}])(?:مقدماتی|از صفر)(?=$|[^\p{L}])/u.test(title)) topicId = "python_beginner";
    else if (/پایتون پیشرفته|پیشرفته پایتون/u.test(title)) topicId = "python_advanced";
  }
  return { categoryId: classification?.category ?? null, topicId };
}

export function importCourseReferences(references: readonly CourseReference[], collectedAt: string) {
  const seen = new Map<string, string>();
  const rows = [];
  const provenance = [];
  const omissions = [];

  for (const reference of references) {
    const url = parseCourseUrl(reference.url);
    if (!url || shorteners.has(hostKey(url.hostname))) {
      omissions.push({
        locator: reference.locator,
        source_url: reference.url,
        reason: url ? "unresolved_short_link" : "invalid_url",
      });
      continue;
    }

    const provider = providersByDomain.get(hostKey(url.hostname));
    const playlist = youtubePlaylistId(url);
    const identity = courseUrlKey(url);
    const previous = seen.get(identity);
    if (previous) {
      omissions.push({ locator: reference.locator, source_url: reference.url, reason: "duplicate", retained_id: previous });
      continue;
    }

    const digest = createHash("sha256").update(identity).digest("hex").slice(0, 24);
    const id = (provider?.id ?? "index") + "-" + digest;
    seen.set(identity, id);

    const { categoryId, topicId } = classify(reference);
    const topics = [...new Set(reference.topics)];
    if (topicId === "python_web" && !topics.includes("Python")) topics.push("Python");

    rows.push({
      id,
      title: reference.title,
      instructor: reference.instructor,
      source_url: url.href,
      provider: provider?.title ?? url.hostname,
      provider_id: provider?.id ?? null,
      content_type: playlist ? "playlist" : "course",
      price_toman: null,
      category_id: categoryId,
      topic_ids: topicId ? [topicId] : [],
      topics: topics.length ? topics : null,
      collected_at: collectedAt,
      // The repository is an index, rather than an official feed from the linked providers.
      collection_method: null,
    });
    provenance.push({
      course_id: id,
      locator: reference.locator,
      source_url: reference.url,
      index_topics: reference.topics,
      index_note: reference.note,
    });
  }

  if (rows.length === 0) throw new Error("No direct course references passed import");
  return { courses: validateCourses(rows), provenance, omissions };
}
