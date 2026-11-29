import type { Course } from "../../lib/courses/validate.ts";
import { courseUrlKey, hostKey, parseCourseUrl, providersByDomain } from "./identity.ts";

type IndexedCourse = Pick<Course, "id" | "source_url" | "category_id" | "topic_ids">;

function targetKind(url: URL) {
  const domain = hostKey(url.hostname);
  if (domain === "youtube.com" && url.pathname === "/results") return "search";
  if (domain === "faradars.org" && url.pathname.startsWith("/how-to-learn/")) return "learning_path";
  if (domain === "classino.com" && url.pathname === "/packagesDetails") return "package";
  if (domain === "toplearn.com" && url.pathname.startsWith("/c/")) return "shortlink";
  return "candidate";
}

export function readSubmittedTargets(input: string, indexedCourses: readonly IndexedCourse[]) {
  const lines = input.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);
  const headerEnd = lines.indexOf("توضیح کوتاه");
  const columnCount = 7;
  const values = lines.slice(headerEnd + 1);
  if (headerEnd < 0 || !values.length || values.length % columnCount !== 0) {
    throw new Error("Expected the owner’s seven-column pasted course list");
  }

  const indexByUrl = new Map<string, IndexedCourse>();
  for (const course of indexedCourses) {
    const url = parseCourseUrl(course.source_url);
    if (url) indexByUrl.set(courseUrlKey(url), course);
  }
  const submittedUrls = new Map<string, number>();
  const targets = [];
  for (let offset = 0; offset < values.length; offset += columnCount) {
    const [number, platform, title, , rawUrl] = values.slice(offset, offset + columnCount);
    const row = offset / columnCount + 1;
    if (number !== String(row)) throw new Error("Unexpected row number at submitted row " + row);

    const url = parseCourseUrl(rawUrl);
    const identity = url ? courseUrlKey(url) : null;
    const indexed = identity ? indexByUrl.get(identity) : undefined;
    const duplicate = identity ? submittedUrls.get(identity) : undefined;
    if (identity && duplicate === undefined) submittedUrls.set(identity, row);

    targets.push({
      submitted_row: row,
      submitted_platform: platform,
      submitted_title: title,
      submitted_url: rawUrl,
      provider_id: url ? providersByDomain.get(hostKey(url.hostname))?.id ?? null : null,
      target_kind: url ? targetKind(url) : "invalid_url",
      duplicate_of_row: duplicate ?? null,
      indexed_reference: indexed ? {
        course_id: indexed.id,
        category_id: indexed.category_id,
        topic_ids: indexed.topic_ids,
      } : null,
    });
  }
  return targets;
}
